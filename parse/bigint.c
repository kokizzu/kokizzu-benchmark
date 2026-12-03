#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

#include "deps/dandclark-bigint/BigInt.h"

#define COUNT 496
#define REPETITIONS 1000
#define GROUPS 5
#define MODULUS UINT64_C(1000000007)

typedef struct { BigInt *a, *b; } Pair;

static const int widths[GROUPS] = {128, 256, 512, 1024, 2048};
static const int pair_counts[GROUPS] = {256, 128, 64, 32, 16};

static uint64_t modulo_big(const BigInt *value) {
    uint64_t remainder = 0;
    for (unsigned int i = value->num_digits; i > 0; i--) {
        remainder = (remainder * 10 + value->digits[i - 1]) % MODULUS;
    }
    if (value->is_negative && remainder != 0) remainder = MODULUS - remainder;
    return remainder;
}

static void require_success(BOOL ok, const char *operation) {
    if (!ok) {
        fprintf(stderr, "BigInt %s failed\n", operation);
        exit(2);
    }
}

int main(void) {
    Pair pairs[COUNT] = {{0}};
    FILE *file = fopen("data/bigint.tsv", "r");
    if (!file) { perror("data/bigint.tsv"); return 2; }

    char left[700], right[700];
    int count = 0;
    while (1) {
        int fields = fscanf(file, "%699s %699s", left, right);
        if (fields == EOF) break;
        if (fields != 2 || count >= COUNT) {
            fprintf(stderr, "wrong bigint input size or malformed row\n");
            fclose(file);
            return 2;
        }
        pairs[count].a = BigInt_from_string(left);
        pairs[count].b = BigInt_from_string(right);
        if (!pairs[count].a || !pairs[count].b || BigInt_compare_int(pairs[count].b, 0) == 0) {
            fprintf(stderr, "invalid bigint input row %d\n", count + 1);
            fclose(file);
            return 2;
        }
        count++;
    }
    fclose(file);
    if (count != COUNT) { fprintf(stderr, "wrong bigint input size\n"); return 2; }

    BigInt *value = BigInt_construct(0);
    BigInt *quotient = BigInt_construct(0);
    BigInt *remainder = BigInt_construct(0);
    if (!value || !quotient || !remainder) {
        fprintf(stderr, "BigInt workspace allocation failed\n");
        return 2;
    }

    uint64_t sums[GROUPS][4] = {{0}};
    int start = 0;
    for (int group = 0; group < GROUPS; group++) {
        int end = start + pair_counts[group];
        for (int repetition = 0; repetition < REPETITIONS; repetition++) {
            for (int i = start; i < end; i++) {
                Pair *pair = &pairs[i];
                require_success(BigInt_assign(value, pair->a), "addition copy");
                require_success(BigInt_add(value, pair->b), "addition");
                sums[group][0] = (sums[group][0] + modulo_big(value)) % MODULUS;

                require_success(BigInt_assign(value, pair->a), "multiplication copy");
                require_success(BigInt_multiply(value, pair->b), "multiplication");
                sums[group][1] = (sums[group][1] + modulo_big(value)) % MODULUS;

                require_success(BigInt_divide(pair->a, pair->b, quotient, remainder), "division");
                sums[group][2] = (sums[group][2] + modulo_big(quotient)) % MODULUS;
                sums[group][3] = (sums[group][3] + modulo_big(remainder)) % MODULUS;
            }
        }
        start = end;
    }

    for (int group = 0; group < GROUPS; group++) {
        printf("bits=%d add=%llu mul=%llu div=%llu rem=%llu\n", widths[group],
            (unsigned long long)sums[group][0], (unsigned long long)sums[group][1],
            (unsigned long long)sums[group][2], (unsigned long long)sums[group][3]);
    }

    BigInt_free(value);
    BigInt_free(quotient);
    BigInt_free(remainder);
    for (int i = 0; i < COUNT; i++) {
        BigInt_free(pairs[i].a);
        BigInt_free(pairs[i].b);
    }
    return 0;
}
