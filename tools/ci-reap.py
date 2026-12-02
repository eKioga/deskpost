#!/usr/bin/env python3
"""Run CI as a subreaper, then drain or kill only our adopted children."""
import argparse
import ctypes
import os
from pathlib import Path
import signal
import subprocess
import sys
import time

DRAIN_SECONDS = 60
KILL_SECONDS = 5
# A dispatched worker count runs only from 2 to 32: one worker runs the suite whole, so no section could be checked.
MIN_WORKERS = 2
MAX_WORKERS = 32


def runner_command(workers):
    """The self-test command, with a dispatched worker count or else the default six."""
    command = ['node', 'test/run-parallel.ts', '--workers', '6', '--keep-logs']
    # Two significant digits at most before int(): a long run of digits would raise instead of falling back.
    significant = workers.lstrip('0') if workers else ''
    if workers and workers.isascii() and workers.isdigit() and len(significant) <= 2 \
            and MIN_WORKERS <= int(significant or '0') <= MAX_WORKERS:
        command[3] = significant
    elif workers:
        print(f'worker count {workers[:40]!r} is not a whole number from {MIN_WORKERS} to {MAX_WORKERS}; using 6', flush=True)
    return command


def children():
    found = []
    for entry in Path('/proc').iterdir():
        if not entry.name.isdigit():
            continue
        try:
            fields = (entry / 'stat').read_text().rsplit(')', 1)[1].split()
            if int(fields[1]) == os.getpid():
                command = (entry / 'cmdline').read_bytes().replace(b'\0', b' ').decode(errors='replace').strip()
                found.append((int(entry.name), command))
        except (FileNotFoundError, ProcessLookupError):
            pass
    return found


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--drain-seconds', type=float, default=DRAIN_SECONDS)
    parser.add_argument('--workers', help='the dispatched worker count, given as --workers=<value>; empty or invalid runs 6')
    parser.add_argument('--self-test', action='store_true', help='check the worker count and the workflow wiring')
    parser.add_argument('command', nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    if not 0 < args.drain_seconds <= DRAIN_SECONDS:
        parser.error('drain seconds must be positive and at most 60')
    if args.workers is not None and args.command:
        parser.error('--workers applies only to the default self-test command')
    command = args.command or runner_command(args.workers)
    if command[0] == '--':
        command = command[1:]
    if not command:
        parser.error('-- needs a command after it')
    if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:
        raise OSError(ctypes.get_errno(), 'PR_SET_CHILD_SUBREAPER')
    print('runner command: ' + ' '.join(command), flush=True)
    child = subprocess.Popen(command)
    # Reap adopted zombies while the runner is alive too (section 430 needs this).
    while True:
        pid, status = os.waitpid(-1, 0)
        if pid == child.pid:
            result = os.waitstatus_to_exitcode(status)
            child.returncode = result
            break
    deadline = time.monotonic() + args.drain_seconds
    while True:
        try:
            pid, _ = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            return result if result >= 0 else 128 - result
        if time.monotonic() >= deadline:
            break
        if pid:
            continue
        time.sleep(0.05)
    # A child can fork during cleanup; rescan without introducing another unbounded wait.
    kill_deadline = time.monotonic() + KILL_SECONDS
    reported = set()
    while True:
        for pid, command in children():
            if pid not in reported:
                print(f'orphans outlived the runner: {pid} {command}', flush=True)
                reported.add(pid)
            try:
                os.kill(pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
        try:
            pid, _ = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            return 1
        if time.monotonic() >= kill_deadline:
            print('orphan reap deadline reached', flush=True)
            return 1
        if not pid:
            time.sleep(0.05)


def self_test():
    """The dispatched count reaches the runner's command; a missing or invalid one keeps six (s244)."""
    import contextlib
    import io
    from types import SimpleNamespace
    from unittest.mock import patch

    def launched(argv):
        commands = []

        def popen(command):
            commands.append(command)
            return SimpleNamespace(pid=100, returncode=None)

        def waitpid(pid, flags):
            if flags == 0:
                return (100, 0)
            raise ChildProcessError()

        with patch.object(sys, 'argv', ['ci-reap.py', *argv]), \
                patch('ctypes.CDLL', return_value=SimpleNamespace(prctl=lambda *args: 0)), \
                patch('subprocess.Popen', side_effect=popen), \
                patch('os.WNOHANG', 1, create=True), patch('os.waitpid', side_effect=waitpid), \
                contextlib.redirect_stdout(io.StringIO()):
            result = main()
        assert result == 0 and len(commands) == 1, (argv, result, commands)
        return commands[0]

    def workers_of(command):
        assert command[:3] == ['node', 'test/run-parallel.ts', '--workers'] and command[4:] == ['--keep-logs'], command
        return command[3]

    cases = {'10': '10', '14': '14', '2': '2', '32': '32', '010': '10', None: '6', '': '6', '6': '6', 'abc': '6',
             '1O': '6', '1': '6', '0': '6', '33': '6', ' 10': '6', '10 ': '6', '-10': '6', '1e1': '6',
             '10; reboot': '6', '١٠': '6', '¹⁰': '6', '--': '6', '--help': '6', '-x': '6',
             '--workers=10': '6', '1' * 5000: '6', '0' * 5000 + '10': '10'}
    for value, expected in cases.items():
        # The workflow's own form: --workers=<value> keeps an option-shaped value a value.
        argv = [] if value is None else [f'--workers={value}']
        got = workers_of(launched(argv))
        assert got == expected, f'worker count {value[:20]!r} ran {got}, expected {expected}'
    explicit = launched(['--', 'python3', '-c', 'pass'])
    assert explicit == ['python3', '-c', 'pass'], explicit
    for argv in (['--workers=', '--', 'python3', '-V'], ['--workers=10', 'python3', '-V'], ['--']):
        try:
            with contextlib.redirect_stderr(io.StringIO()):
                launched(argv)
        except SystemExit as refused:
            assert refused.code == 2, (argv, refused.code)
        else:
            raise AssertionError(f'{argv} was not refused')
    # The workflow hands the dispatch input to this reaper, never into the script text.
    workflow = (Path(__file__).resolve().parent.parent / '.forgejo' / 'workflows' / 'ci.yml').read_text(encoding='utf-8')
    for needle in ("      workers:\n", "        default: '6'\n", "WORKERS: ${{ github.event.inputs.workers || '' }}",
                   'python3 ../tools/ci-reap.py --workers="$WORKERS"'):
        assert needle in workflow, f'ci.yml lacks {needle!r}'
    assert workflow.count('inputs.workers') == 1, 'ci.yml reads the input outside the WORKERS variable'
    print(f'ci-reap self-test: {len(cases) + 5} checks passed', flush=True)
    return 0


if __name__ == '__main__':
    sys.exit(main())
