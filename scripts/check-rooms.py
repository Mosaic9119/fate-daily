"""Run after npm run build:www with Python Playwright and Chromium or WebKit."""
import os
import shutil
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root = Path("www").resolve()
pages = {
    "index": "oracle", "school": "university", "shop": "emporium",
    "archives": "archives", "archives#editions": "editions",
    "journal": "journal", "circle": "circle", "deck": "arcana",
    "reading": "oracle", "index#compare": "synastry", "index#chart": "observatory"
}


def local(route):
    url = urlparse(route.request.url)
    file = (root / url.path.lstrip("/")).resolve()
    if url.hostname == "local.test" and root in file.parents and file.is_file():
        route.fulfill(path=file)
    else:
        route.abort()


def check(page, name, room):
    file, _, fragment = name.partition("#")
    page.goto(f"https://local.test/{file}.html#{fragment}")
    if room != "emporium":
        page.wait_for_selector(f'body[data-room="{room}"]', timeout=5000)
    # WebKit may still be painting the previous room on same-page hash changes.
    page.wait_for_function("""room => {
        const el = room === 'emporium' ? document.querySelector('main') : document.body;
        return getComputedStyle(el, '::before').backgroundImage.includes('/' + room + '.webp');
    }""", arg=room, timeout=10000)
    page.evaluate("""async room => {
        const el = room === 'emporium' ? document.querySelector('main') : document.body;
        const bg = getComputedStyle(el, '::before').backgroundImage;
        const img = new Image();
        img.src = 'assets/rooms/' + room + '.webp';
        if (!bg.includes(img.src)) throw Error(bg);
        await img.decode();
        await document.fonts.ready;
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    }""", room)
    page.evaluate("""() => {
        const links = [...document.querySelectorAll('header a,.site-tabs button,.school-tabs button')];
        const boxes = [];
        for (const el of links) {
            const b = el.getBoundingClientRect();
            if (!b.width || b.left < -1 || b.right > innerWidth + 1 ||
                el.scrollWidth > el.clientWidth + 1 ||
                boxes.some(r => r.left < b.right && r.right > b.left &&
                    r.top < b.bottom && r.bottom > b.top))
                throw Error(el.outerHTML);
            boxes.push(b);
        }
        if (location.hash === '#editions') {
            const h = document.querySelector('#editions h2').getBoundingClientRect();
            if (h.top < 0 || h.bottom > innerHeight) throw Error('Editions heading clipped');
        }
    }""")
    if os.getenv("CAPTURES"):
        page.screenshot(path=f"{os.environ['CAPTURES']}/{page.viewport_size['width']}{name}.png")
    if name == "index":
        page.locator("#site-tab-tarot").click()
        page.wait_for_selector('body[data-room="arcana"]')
        # Safari does not automatically focus a clicked button.
        page.locator("#site-tab-tarot").focus()
        page.keyboard.press("ArrowRight")
        page.wait_for_selector('body[data-room="university"]', timeout=10000)
    if name == "journal":
        page.locator("#journal-export").focus()
        assert page.locator("#journal-export").evaluate(
            "el => getComputedStyle(el).backgroundColor === 'rgb(20, 43, 74)' && getComputedStyle(el).outlineStyle !== 'none'")


with sync_playwright() as pw:
    browser = (pw.webkit.launch() if os.getenv("WEBKIT") else
               pw.chromium.launch(executable_path=shutil.which("chromium")))
    for width, height in [(320, 568), (390, 844), (1440, 900)]:
        tab = browser.new_page(viewport=dict(width=width, height=height),
                               is_mobile=width < 700, has_touch=width < 700,
                               reduced_motion="reduce")
        tab.route("**/*", local)
        for name, room in pages.items():
            print(width, name, flush=True)
            check(tab, name, room)
        tab.close()
    browser.close()
