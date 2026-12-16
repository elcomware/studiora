import json
from pathlib import Path
import tempfile
import unittest
from urllib.request import Request

from live_edit_probe import LoopbackRedirect, has_guest_heading, saved_heading_revision, same_loopback_origin


class LiveEditProbeTest(unittest.TestCase):
    def test_only_actual_heading_is_receipt(self):
        self.assertTrue(has_guest_heading('<h2 class="wp-block-heading">Fresh <em>&amp; live</em></h2>', 'Fresh & live'))
        self.assertFalse(has_guest_heading('<script>Fresh &amp; live</script><p>Fresh &amp; live</p>', 'Fresh & live'))
        self.assertFalse(has_guest_heading('<h2>Fresh &amp; live extra</h2>', 'Fresh & live'))
        with self.assertRaisesRegex(AssertionError, 'administrator'):
            has_guest_heading("<div id='wpadminbar'></div><h2>Fresh &amp; live</h2>", 'Fresh & live')

    def test_origin_must_stay_on_the_original_disposable_port(self):
        original = 'http://127.0.0.1:42123/'
        self.assertTrue(same_loopback_origin(original, original + '?check=1'))
        self.assertFalse(same_loopback_origin(original, 'http://127.0.0.1:42124/'))
        self.assertFalse(same_loopback_origin(original, 'https://example.test/'))
        self.assertFalse(same_loopback_origin('https://example.test/', 'https://example.test/'))
        self.assertFalse(same_loopback_origin(original, 'http://user@127.0.0.1:42123/'))

    def test_redirect_rejects_a_different_port_before_request(self):
        original = Request('http://127.0.0.1:42123/')
        redirect = LoopbackRedirect()
        ok = redirect.redirect_request(original, None, 302, 'Found', {}, original.full_url + '?check=1')
        self.assertEqual(ok.full_url, original.full_url + '?check=1')
        with self.assertRaisesRegex(AssertionError, 'leave the original'):
            redirect.redirect_request(original, None, 302, 'Found', {}, 'http://127.0.0.1:42124/')

    def test_disk_receipt_requires_new_revision_and_home_heading(self):
        heading = {'type': 'heading', 'props': {'text': 'Fresh & live'}}
        ordinary = {'type': 'paragraph', 'props': {'text': 'Fresh & live'}}
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / 'site.json'
            def write(revision, node):
                path.write_text(json.dumps({'revision': revision, 'pages': [{'id': 'home', 'nodes': [node]}]}))
            write(8, heading)
            self.assertIsNone(saved_heading_revision(path, 8, 'Fresh & live'))
            write(9, ordinary)
            self.assertIsNone(saved_heading_revision(path, 8, 'Fresh & live'))
            write(10, {'type': 'group', 'children': [heading]})
            self.assertEqual(saved_heading_revision(path, 8, 'Fresh & live'), 10)


if __name__ == '__main__':
    unittest.main()
