"""Run the same stored fixtures against JavaScript, Python, C++ and Java.

These tools take numbers, so the comparison is exact text: each fixture stores the whole
expected output line, not a number, and every language writes it with the same rounding rule.
"""
import argparse
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent
STEM = 'logic'
JAVA_CLASS = 'Logic'
LANGUAGES = ('js', 'python', 'cpp', 'java')


def run_language(language, incoming, workdir):
    binary = str(Path(workdir) / STEM)
    commands = {
        'js': ['node', 'cli.mjs'],
        'python': [sys.executable, f'{STEM}.py'],
        'cpp': [binary],
        'java': ['java', '-Dfile.encoding=UTF-8', f'{JAVA_CLASS}.java'],
    }
    result = subprocess.run(commands[language], cwd=ROOT, input=incoming, text=True,
                            capture_output=True, check=True, timeout=120)
    return result.stdout.splitlines()


def verify(languages):
    cases = json.loads((ROOT / 'cases.json').read_text())
    incoming = ''.join(case['input'] + '\n' for case in cases)
    with TemporaryDirectory() as workdir:
        if 'cpp' in languages:
            subprocess.run(['g++', '-std=c++17', '-Wall', '-Wextra', '-Wpedantic', '-Werror',
                            '-O2', f'{STEM}.cpp', '-o', str(Path(workdir) / STEM)],
                           cwd=ROOT, check=True)
        for language in languages:
            rows = run_language(language, incoming, workdir)
            assert len(rows) == len(cases), f'{language}: {len(rows)} lines for {len(cases)} cases'
            for row, case in zip(rows, cases):
                assert row == case['expected'], f'{language}/{case["name"]}: got "{row}"; expected "{case["expected"]}"'
            print(f'{language} | PASS {len(cases)}/{len(cases)}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--language', choices=LANGUAGES)
    arguments = parser.parse_args()
    verify([arguments.language] if arguments.language else LANGUAGES)
