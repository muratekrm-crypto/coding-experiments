from avm_pipeline.robots import RobotsPolicy

UA = "IstanbulAVMRegistryBot"


def test_disallow_all():
    policy = RobotsPolicy.parse("User-agent: *\nDisallow: /\n")
    assert not policy.can_fetch(UA, "https://example.com/anything")
    assert policy.can_fetch(UA, "https://example.com/robots.txt")


def test_specific_group_overrides_wildcard():
    text = "User-agent: wget\nAllow: /\n\nUser-agent: *\nDisallow: /\n"
    policy = RobotsPolicy.parse(text)
    assert policy.can_fetch("wget", "https://example.com/file")
    assert not policy.can_fetch(UA, "https://example.com/file")


def test_wildcards_and_end_anchor():
    policy = RobotsPolicy.parse("User-agent: *\nDisallow: /*.pbf$\nDisallow: /*?\n")
    assert not policy.can_fetch(UA, "https://example.com/osm/Istanbul.osm.pbf")
    assert policy.can_fetch(UA, "https://example.com/osm/Istanbul.osm.pbf.md5")
    assert not policy.can_fetch(UA, "https://example.com/search?q=x")
    assert policy.can_fetch(UA, "https://example.com/magazalar")


def test_longest_match_wins_and_allow_wins_ties():
    text = "User-agent: *\nDisallow: /w/\nAllow: /w/load.php\n"
    policy = RobotsPolicy.parse(text)
    assert not policy.can_fetch(UA, "https://example.com/w/api.php")
    assert policy.can_fetch(UA, "https://example.com/w/load.php?x=1")
    tie = RobotsPolicy.parse("User-agent: *\nDisallow: /a\nAllow: /a\n")
    assert tie.can_fetch(UA, "https://example.com/a")


def test_empty_disallow_allows_everything():
    policy = RobotsPolicy.parse("User-agent: *\nDisallow:\n")
    assert policy.can_fetch(UA, "https://example.com/kat-plani")


def test_missing_and_unreachable():
    assert RobotsPolicy.allow_all().can_fetch(UA, "https://example.com/x")
    assert not RobotsPolicy.disallow_all().can_fetch(UA, "https://example.com/x")


def test_crawl_delay_and_grouped_agents():
    text = "User-agent: a\nUser-agent: IstanbulAVMRegistryBot\nCrawl-delay: 7\nDisallow: /private\n"
    policy = RobotsPolicy.parse(text)
    assert policy.crawl_delay(UA) == 7
    assert not policy.can_fetch(UA, "https://example.com/private/x")
    assert policy.can_fetch("otherbot", "https://example.com/private/x")


def test_non_ascii_paths():
    policy = RobotsPolicy.parse("User-agent: *\nDisallow: /mağazalar/gizli\n")
    assert not policy.can_fetch(UA, "https://example.com/mağazalar/gizli/1")
    assert not policy.can_fetch(UA, "https://example.com/ma%C4%9Fazalar/gizli/1")
    assert policy.can_fetch(UA, "https://example.com/mağazalar")
