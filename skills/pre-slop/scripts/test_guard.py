"""Offline regression checks. Run with python3 -B scripts/test_guard.py."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import guard


def proposal(changes):
    return '*** Begin Patch\n'+changes+'\n*** End Patch\n'


def add(html, file='index.html'):
    return '*** Add File: '+file+'\n+'+html.replace('\n','\n+')


class GateTests(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)
        self.page=self.root/'index.html'

    def send(self,changes,code=0,action='apply'):
        p=subprocess.run([sys.executable,guard.__file__,action],cwd=self.root,
                         input=proposal(changes),text=True,capture_output=True)
        self.assertEqual(p.returncode,code,p.stdout+p.stderr)
        return json.loads(p.stdout or p.stderr)

    def test_rejects_missing_alt_before_creation(self):
        result=self.send(add('<img src="rose.png">'),2)
        self.assertEqual(result['blocked'][0]['rule'],'img-no-alt')
        self.assertFalse(self.page.exists())

    def test_approved_change_and_prevent_regression(self):
        self.assertTrue(self.send(add('<img src="rose.png" alt="Pink rose">'))['applied'])
        before=self.page.read_bytes()
        self.send('*** Update File: index.html\n@@\n-<img src="rose.png" alt="Pink rose">\n+<img src="rose.png">',2)
        self.assertEqual(self.page.read_bytes(),before)

    def test_dry_run(self):
        result=self.send(add('<img alt="" src="petal.png">'),0,'check')
        self.assertFalse(result['applied'])
        self.assertFalse(self.page.exists())

    def test_context_outside_hunk(self):
        self.page.write_text('<img\n  src="flower.png"\n  alt="Flower"\n>\n')
        before=self.page.read_bytes()
        self.send('*** Update File: index.html\n@@\n-  alt="Flower"',2)
        self.assertEqual(self.page.read_bytes(),before)

    def test_multiple_paths(self):
        self.send(add('<h1>Spring</h1>')+'\n'+add('<img src="x">','bad.html'),2)
        self.assertEqual(list(self.root.iterdir()),[])

    def test_preexisting_untouched(self):
        self.page.write_text('<img src="x">\n<p>Before</p>\n')
        self.send('*** Update File: index.html\n@@\n-<p>Before</p>\n+<p>After</p>')
        self.assertIn('After',self.page.read_text())

    def test_priority(self):
        self.send(add('<img alt="Rose" loading="lazy" fetchPriority="high" src={rose} />','view.tsx'),2)

    def test_zoom(self):
        self.send(add('<meta name="viewport" content="user-scalable=no">'),2)

    def test_bad_path(self):
        self.send(add('<h1>Bad</h1>','../escape.html'),1)

    def test_unsupported_type_no_write(self):
        self.send(add('unknown','draft.unknown'),1)
        self.assertFalse((self.root/'draft.unknown').exists())

    def test_locked_rules(self):
        lock=guard.dependency()
        for name in lock['files']:
            self.assertTrue(guard.verified(lock,name).is_file())

    def test_changed_detector(self):
        lock=guard.dependency()
        lock['files']['scripts/detect.cjs']['sha256']='wrong'
        with self.assertRaises(ValueError):
            guard.verified(lock,'scripts/detect.cjs')

    def test_offline(self):
        with patch.object(guard,'fetch',side_effect=OSError('offline')):
            self.assertEqual(guard.status(guard.dependency())['status'],'unavailable')

    def test_new_stable_tag(self):
        lock=guard.dependency()
        replies=[b'{"tag_name":"v999.0.0"}',json.dumps({'sha':'a'*40}).encode()]
        with patch.object(guard,'fetch',side_effect=replies):
            result=guard.status(lock)
        self.assertEqual(result['status'],'update-available')
        self.assertIn('a'*40,result['guides'])
        self.assertNotEqual(lock['tag'],result['latest'])

    def test_prerelease_is_not_an_upgrade(self):
        with patch.object(guard,'fetch',return_value=b'{"tag_name":"v999.0.0","prerelease":true}'):
            self.assertEqual(guard.status(guard.dependency())['status'],'unavailable')

if __name__=='__main__':
    unittest.main()
