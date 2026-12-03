#include <cstdint>
using namespace std;
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define COUNT 496
#define REPETITIONS 1000
#define GROUPS 5
#define BASE 10000u
#define LIMBS 320
#define MOD 1000000007ull

typedef struct { uint32_t d[LIMBS]; int n; } Big;
typedef struct { Big a, b; } Pair;
static const int widths[GROUPS] = {128, 256, 512, 1024, 2048};
static const int pair_counts[GROUPS] = {256, 128, 64, 32, 16};

static void trim(Big *x) { while (x->n > 0 && x->d[x->n - 1] == 0) x->n--; }
static void zero(Big *x) { memset(x, 0, sizeof(*x)); }
static Big parse_big(const char *s) {
    Big x; zero(&x);
    size_t len = strlen(s);
    for (size_t end = len; end > 0;) {
        size_t start = end >= 4 ? end - 4 : 0;
        uint32_t part = 0;
        for (size_t i = start; i < end; i++) part = part * 10 + (uint32_t)(s[i] - '0');
        x.d[x.n++] = part;
        end = start;
    }
    trim(&x); return x;
}
static int cmp(const Big *a, const Big *b) {
    if (a->n != b->n) return a->n < b->n ? -1 : 1;
    for (int i = a->n - 1; i >= 0; i--) if (a->d[i] != b->d[i]) return a->d[i] < b->d[i] ? -1 : 1;
    return 0;
}
static void add_small(Big *x, uint32_t v) {
    uint64_t carry = v; int i = 0;
    while (carry) {
        if (i >= x->n) x->d[x->n++] = 0;
        uint64_t cur = (uint64_t)x->d[i] + carry;
        x->d[i] = (uint32_t)(cur % BASE); carry = cur / BASE; i++;
    }
}
static void mul_small(Big *x, uint32_t v) {
    if (v == 0 || x->n == 0) { zero(x); return; }
    uint64_t carry = 0;
    for (int i = 0; i < x->n; i++) { uint64_t cur = (uint64_t)x->d[i] * v + carry; x->d[i] = (uint32_t)(cur % BASE); carry = cur / BASE; }
    if (carry) x->d[x->n++] = (uint32_t)carry;
}
static uint32_t div_small(Big *x, uint32_t v) {
    uint64_t rem = 0;
    for (int i = x->n - 1; i >= 0; i--) { uint64_t cur = rem * BASE + x->d[i]; x->d[i] = (uint32_t)(cur / v); rem = cur % v; }
    trim(x); return (uint32_t)rem;
}
static Big add(const Big *a, const Big *b) {
    Big r; zero(&r); int n = a->n > b->n ? a->n : b->n; uint64_t carry = 0;
    for (int i = 0; i < n; i++) { uint64_t cur = carry + (i < a->n ? a->d[i] : 0) + (i < b->n ? b->d[i] : 0); r.d[i] = (uint32_t)(cur % BASE); carry = cur / BASE; }
    r.n = n; if (carry) r.d[r.n++] = (uint32_t)carry; return r;
}
static Big sub(const Big *a, const Big *b) {
    Big r; zero(&r); int64_t borrow = 0;
    for (int i = 0; i < a->n; i++) { int64_t cur = (int64_t)a->d[i] - (i < b->n ? b->d[i] : 0) - borrow; if (cur < 0) { cur += BASE; borrow = 1; } else borrow = 0; r.d[i] = (uint32_t)cur; }
    r.n = a->n; trim(&r); return r;
}
static Big mul(const Big *a, const Big *b) {
    Big r; zero(&r);
    if (!a->n || !b->n) return r;
    r.n = a->n + b->n;
    for (int i = 0; i < a->n; i++) {
        uint64_t carry = 0;
        for (int j = 0; j < b->n; j++) { uint64_t cur = (uint64_t)r.d[i+j] + (uint64_t)a->d[i] * b->d[j] + carry; r.d[i+j] = (uint32_t)(cur % BASE); carry = cur / BASE; }
        int k = i + b->n;
        while (carry) { uint64_t cur = (uint64_t)r.d[k] + carry; r.d[k] = (uint32_t)(cur % BASE); carry = cur / BASE; k++; }
    }
    trim(&r); return r;
}
static void divmod_big(const Big *a, const Big *b, Big *q, Big *rem) {
    if (!b->n) { fprintf(stderr, "division by zero\n"); exit(2); }
    int bits[LIMBS * 14], nb = 0; Big t = *a;
    while (t.n) bits[nb++] = (int)div_small(&t, 2);
    zero(q); zero(rem);
    for (int i = nb - 1; i >= 0; i--) {
        mul_small(q, 2); mul_small(rem, 2); add_small(rem, (uint32_t)bits[i]);
        if (cmp(rem, b) >= 0) { *rem = sub(rem, b); add_small(q, 1); }
    }
}
static uint64_t mod_big(const Big *x) {
    uint64_t rem = 0;
    for (int i = x->n - 1; i >= 0; i--) rem = (rem * BASE + x->d[i]) % MOD;
    return rem;
}
int main(void) {
    Pair pairs[COUNT]; FILE *f = fopen("data/bigint.tsv", "r"); if (!f) { perror("data/bigint.tsv"); return 2; }
    char a[700], b[700]; int count = 0;
    while (count < COUNT && fscanf(f, "%699s %699s", a, b) == 2) { pairs[count].a = parse_big(a); pairs[count].b = parse_big(b); count++; }
    fclose(f); if (count != COUNT) { fprintf(stderr, "wrong bigint input size\n"); return 2; }
    uint64_t sums[GROUPS][4] = {{0}};
    int start = 0;
    for (int group = 0; group < GROUPS; group++) {
        int end = start + pair_counts[group];
        for (int repetition = 0; repetition < REPETITIONS; repetition++) {
            for (int i = start; i < end; i++) {
                Big x = add(&pairs[i].a, &pairs[i].b), y = mul(&pairs[i].a, &pairs[i].b), q, r;
                divmod_big(&pairs[i].a, &pairs[i].b, &q, &r);
                sums[group][0] = (sums[group][0] + mod_big(&x)) % MOD; sums[group][1] = (sums[group][1] + mod_big(&y)) % MOD;
                sums[group][2] = (sums[group][2] + mod_big(&q)) % MOD; sums[group][3] = (sums[group][3] + mod_big(&r)) % MOD;
            }
        }
        start = end;
    }
    for (int group = 0; group < GROUPS; group++)
        printf("bits=%d add=%llu mul=%llu div=%llu rem=%llu\n", widths[group],
            (unsigned long long)sums[group][0], (unsigned long long)sums[group][1],
            (unsigned long long)sums[group][2], (unsigned long long)sums[group][3]);
    return 0;
}
