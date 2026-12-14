import datetime as dt
import unittest
from unittest.mock import patch
import refresh

NOW = dt.datetime(2026, 12, 14, 18, tzinfo=refresh.CST)


def inputs(day="2026-12-14", price=5.825):
    f = [""] * 60
    f[0] = 'v_hk03613="100'
    f[2], f[3], f[4], f[30], f[39], f[45] = (
        "03613",
        "5.825",
        "5.8",
        "2026/12/14 16:09:00",
        "12.30",
        "HKD",
    )
    history = (
        'rel="canonical" href="https://stockanalysis.com/quote/hkg/3613/history/" (HKG:3613) '
        'Currency is HKD cols:["t","c"],v:[["'
        + day
        + '","2026-12-11"],['
        + str(price)
        + ",5.8]]"
    )
    return ["~".join(f).encode(), history.encode()]


class PriceTest(unittest.TestCase):
    def test_repeat_and_precision(self):
        with patch.object(refresh, "get", side_effect=inputs() * 2):
            old = refresh.collect("hk03613", NOW, {})
            self.assertEqual(old["observations"], [["2026-12-14", 5.825, 12.3]])
            self.assertEqual(old, refresh.collect("hk03613", NOW, old))

    def test_conflict_and_revisions(self):
        for bad in (
            inputs(price=5.82),
            inputs(day="2026-12-10"),
            [inputs()[0].replace(b"HKD", b"USD")],
            inputs(),
        ):
            with (
                patch.object(refresh, "get", side_effect=bad),
                self.assertRaises(ValueError),
            ):
                refresh.collect(
                    "hk03613",
                    NOW,
                    {"observations": [["2026-12-14", 5.80, 12.3]]}
                    if bad == inputs()
                    else {},
                )

    def test_intraday(self):
        with (
            patch.object(
                refresh, "get", side_effect=[inputs()[0].replace(b"16:09", b"15:35")]
            ),
            self.assertRaises(ValueError),
        ):
            refresh.collect("hk03613", NOW, {})
