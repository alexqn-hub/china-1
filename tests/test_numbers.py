from mebrief.numbers import extract, matches


def values(text):
    return [n.value for n in extract(text)]


def test_formats():
    assert values("exports reached US$16.3 billion") == [16.3]
    assert values("1,234,567 workers") == [1234567]
    assert values("12,5 % de croissance") == [12.5]
    assert values("un marché de 1 234 millions") == [1234]
    assert values("1.234.567,8 VND") == [1234567.8]


def test_ignores_years_small_counts_ids_and_legal_refs():
    assert values("In 2024, three of the 5 conditions [TAR-01] under Decree 31/2022/ND-CP") == []
    assert values("HS chapter 94 and 8% VAT") == [8]


def test_matching_rounding_and_scale():
    n = extract("about 16 billion")[0]
    assert matches(n, [16.3e9])  # rounding to the written precision is accepted
    assert not matches(extract("about 18 billion")[0], [16.3e9])
    assert matches(extract("about 16.3 billion")[0], [16_300_000_000])
    assert matches(extract("16.3")[0], [16.27])
    assert not matches(extract("17.5")[0], [16.3])


def test_ranges_keep_both_bounds():
    assert values("70-80% of inputs") == [70, 80]
