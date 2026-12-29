"""Live smoke test for the disposable Linux runner."""
import base64
import json
import subprocess
import time
from pathlib import Path
from urllib.request import Request, urlopen

host = 'http://127.0.0.1:4600'
driver = 'http://127.0.0.1:9515'


def call(url, data=None, method=None):
    body = None if data is None else json.dumps(data).encode()
    with urlopen(Request(url, body, {'Content-Type': 'application/json'}, method=method), timeout=30) as response:
        return json.load(response)


assert call(host + '/paperclip') == {'state': 'connected', 'enabled': True}
process = subprocess.Popen(['chromedriver', '--port=9515'], stdout=subprocess.DEVNULL)
try:
    for _ in range(50):
        try:
            call(driver + '/status')
            break
        except OSError:
            time.sleep(.2)
    session = driver + '/session/' + call(driver + '/session', {'capabilities': {'alwaysMatch': {
        'browserName': 'chrome', 'goog:chromeOptions': {'args': ['--headless', '--disable-dev-shm-usage']}
    }}})['value']['sessionId']

    def js(script):
        return call(session + '/execute/sync', {'script': script, 'args': []})['value']

    def wait_for(expression):
        for _ in range(100):
            if js('return ' + expression):
                return
            time.sleep(.2)
        raise AssertionError(expression)

    for width in (1300, 390):
        call(session + '/goog/cdp/execute', {'cmd': 'Emulation.setDeviceMetricsOverride',
             'params': {'width': width, 'height': 850, 'deviceScaleFactor': 1, 'mobile': False}})
        call(session + '/url', {'url': host})
        wait_for("document.querySelector('#connection').textContent.includes('connected')")
        for lang in ('en', 'fa'):
            if lang == 'fa':
                js("document.querySelector('#language').click()")
                wait_for("document.querySelector('#connection').textContent.includes('متصل')")
            js("document.querySelector('#menu').click()")
            wait_for("document.querySelector('#landing').open && !document.querySelector('#tasks').hidden")
            if width == 1300 and lang == 'en':
                js("document.querySelector('#submitDemo').click()")
                wait_for("document.querySelector('#result').textContent.includes('No reply yet')")
                task = call(host + '/paperclip')['task']
                assert task['id'] and task['status'] == 'todo' and task['result'] is None
            js("document.querySelector('#landing .close').click()")
            assert js("return document.documentElement.scrollWidth <= innerWidth")
            js("document.querySelector('footer').scrollIntoView()")
            Path(f'campus-{width}-{lang}.png').write_bytes(base64.b64decode(call(session + '/screenshot')['value']))
    call(session, method='DELETE')
finally:
    process.terminate()
    process.wait()
