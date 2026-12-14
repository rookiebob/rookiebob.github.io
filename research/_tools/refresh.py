"""Refresh the two listed companies from public sources."""

import datetime as dt
import gzip
import zlib
import json
import math
import re
import sys
from pathlib import Path
from urllib.request import Request, urlopen

CST = dt.timezone(dt.timedelta(hours=8))
NAMES = {"hk03613": ("hkg", "3613", "HKD"), "sh603195": ("sha", "603195", "CNY")}


def get(url):
    headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
        "Accept-Encoding": "gzip, deflate",
    }
    try:
        with urlopen(Request(url, headers=headers), timeout=25) as r:
            enc = r.headers.get("Content-Encoding", "")
            raw = r.read()
    except OSError:
        print("Failed to load", url)
        raise
    if enc == "gzip":
        return gzip.decompress(raw)
    if enc == "deflate":
        return zlib.decompress(raw)
    return raw


def positive(x):
    value = float(x)
    if not math.isfinite(value) or value <= 0:
        raise ValueError("Not a valid positive number")
    return value


def collect(key, now, previous):
    market, ticker, unit = NAMES[key]
    raw = get("https://qt.gtimg.cn/q=" + key).decode("gb18030").strip()
    f = raw.rstrip('";').split("~")
    if not raw.startswith(f'v_{key}="') or f[2] != key[2:] or unit not in f:
        raise ValueError("Quote identity mismatch")
    stamp = dt.datetime.strptime(
        f[30], "%Y/%m/%d %H:%M:%S" if market == "hkg" else "%Y%m%d%H%M%S"
    ).replace(tzinfo=CST)
    if stamp > now or stamp.hour < (16 if market == "hkg" else 15):
        raise ValueError("Not a closing quote")
    day = stamp.date().isoformat()
    old = previous.get("observations", [])
    if old and day < old[-1][0]:
        raise ValueError("Quote older than the last observation")
    price, prior, pe = map(positive, (f[3], f[4], f[39]))
    url = f"https://stockanalysis.com/quote/{market}/{ticker}/history/"
    page = get(url).decode()
    match = re.search(r'cols:(\["t"[^\]]+\]),v:', page)
    if (
        not match
        or f'rel="canonical" href="{url}"' not in page
        or f"({market.upper()}:{ticker})" not in page
        or f"Currency is {unit}" not in page
    ):
        raise ValueError("History identity mismatch")
    data = dict(
        zip(
            json.loads(match[1]),
            json.JSONDecoder().raw_decode(page[match.end() :])[0],
            strict=True,
        )
    )
    bars = sorted(
        [dt.date.fromisoformat(date).isoformat(), positive(price)]
        for date, price in zip(data["t"], data["c"], strict=True)
    )
    if (
        len(bars) < 2
        or len(set(t for t, p in bars)) != len(bars)
        or bars[-1][0] != day
        or abs(bars[-1][1] - price) > 0.00051
    ):
        raise ValueError("Conflicting prices or dates")
    obs = [r for r in old if r[0] != day] + [[day, price, pe]]
    if old and old[-1][0] == day and old[-1] != obs[-1]:
        raise ValueError("Review revision before replacing a published observation")
    result = {"unit": unit, "previous": prior, "bars": bars[-61:], "observations": obs}
    if now.date() != stamp.date():
        if old and old[-1][0] == day:
            print(key, "no newer session", day)
            return previous
        if now.date() - stamp.date() > dt.timedelta(days=4):
            raise ValueError("Stale price")
    print(key, day, price, pe)
    return result


def refresh(path, now):
    existing = json.loads(path.read_text()) if path.exists() else {}
    prices = {}
    failures = []
    for key in NAMES:
        try:
            prices[key] = collect(key, now, existing.get(key, {}))
        except (OSError, ValueError, TypeError, IndexError, KeyError) as error:
            print(key, "retaining prior data", type(error).__name__, str(error)[:90])
            failures.append(key)
            if key in existing:
                prices[key] = existing[key]
    if set(prices) != set(NAMES):
        raise ValueError("No verified initial observations")
    path.write_text(json.dumps(prices, allow_nan=False, separators=(",", ":")) + "\n")
    return failures


if __name__ == "__main__":
    failures = refresh(Path(sys.argv[1]), dt.datetime.now(CST))
    if failures:
        raise SystemExit(2)
