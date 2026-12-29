"""Exact two-sided paired sign permutations, with one swap per source block."""

from collections import Counter, defaultdict


def paired_p(differences):
    """Pr(|sum(e_i * d_i)| >= |observed|), for all equiprobable +/- signs.

    d_i is the net correct count within source i. Remove zero-weight blocks.
    Count the smaller tail with integer arithmetic. Repeated weights use
    a binomial polynomial. Inclusive tails ensure ties count as extreme.
    """
    ds = [x for x in differences if x]
    observed = abs(sum(ds))
    if not observed:
        return 1.0
    counts = Counter(map(abs, ds))
    limit = (sum(map(abs, ds)) - observed) // 2
    # Truncate the polynomial above the tail. Process the most frequent
    # weight last so that it needs a single cumulative probability lookup.
    freq = counts.most_common()
    terms = [1]
    for w, count in reversed(freq[1:]):
        for _ in range(count):
            old = len(terms)
            terms.extend([0] * min(w, limit + 1 - old))
            for j in range(len(terms) - 1, w - 1, -1):
                terms[j] += terms[j - w]
    w, count = freq[0]
    part, total, tails = 1, 0, []
    for k in range(min(count, limit // w) + 1):
        total += part
        tails.append(total)
        part = part * (count - k) // (k + 1)
    extreme = sum(v * tails[min(count, (limit - k) // w)] for k, v in enumerate(terms))
    return (2 * extreme) / (1 << len(ds))


def holm(values):
    order = sorted(range(len(values)), key=values.__getitem__)
    adjusted = [0.0] * len(order)
    previous = 0.0
    for rank, i in enumerate(order):
        previous = min(1.0, max(previous, (len(order) - rank) * values[i]))
        adjusted[i] = previous
    return adjusted


def summary(pairs):
    blocks = defaultdict(int)
    transitions = Counter()
    for pair in pairs:
        blocks[pair.block] += int(pair.b_pass) - int(pair.a_pass)
        transitions[pair.outcome] += 1
    n = len(pairs)
    gains, losses = transitions["gain"], transitions["loss"]
    both = transitions["both"]
    return dict(
        n=n,
        blocks=len(blocks),
        informative=sum(v != 0 for v in blocks.values()),
        a=both + losses,
        b=both + gains,
        gains=gains,
        losses=losses,
        both=both,
        neither=transitions["neither"],
        delta_pp=100 * (gains - losses) / n,
        p=paired_p(blocks.values()),
    )
