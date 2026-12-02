#include <inttypes.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

#define COUNT 10000
#define BATCHES 16

int main(void) {
    FILE *input = fopen("data/conversions.tsv", "r");
    if (input == NULL) return 2;
    int32_t values32[COUNT];
    int64_t values64[COUNT];
    uint32_t scaled[COUNT];
    char text32[COUNT][16], text64[COUNT][32];
    char textf32[COUNT][32], textf64[COUNT][32];
    int32_t parsed32[COUNT];
    int64_t parsed64[COUNT];
    float parsedf32[COUNT];
    double parsedf64[COUNT];

    for (int i = 0; i < COUNT; ++i) {
        if (fscanf(input, "%" SCNd32 "\t%" SCNd64 "\t%" SCNu32,
                   &values32[i], &values64[i], &scaled[i]) != 3) return 3;
    }
    fclose(input);

    size_t chars32 = 0, chars64 = 0, charsf32 = 0, charsf64 = 0;
    int64_t sum32 = 0, sum64 = 0, sumf32 = 0, sumf64 = 0;
    for (int batch = 0; batch < BATCHES; ++batch) {
      chars32 = chars64 = charsf32 = charsf64 = 0;
      sum32 = sum64 = sumf32 = sumf64 = 0;
      for (int i = 0; i < COUNT; ++i) {
        int n32 = snprintf(text32[i], sizeof text32[i], "%" PRId32, values32[i]);
        int n64 = snprintf(text64[i], sizeof text64[i], "%" PRId64, values64[i]);
        float f32 = (float)scaled[i] / 100000.0f;
        double f64 = (double)scaled[i] / 100000.0;
        int nf32 = snprintf(textf32[i], sizeof textf32[i], "%.5f", (double)f32);
        int nf64 = snprintf(textf64[i], sizeof textf64[i], "%.5f", f64);
        if (n32 < 0 || n64 < 0 || nf32 < 0 || nf64 < 0) return 4;
        chars32 += (size_t)n32;
        chars64 += (size_t)n64;
        charsf32 += (size_t)nf32;
        charsf64 += (size_t)nf64;
      }
      for (int i = 0; i < COUNT; ++i) {
        char *end32, *end64, *endf32, *endf64;
        long v32 = strtol(text32[i], &end32, 10);
        long long v64 = strtoll(text64[i], &end64, 10);
        float vf32 = strtof(textf32[i], &endf32);
        double vf64 = strtod(textf64[i], &endf64);
        if (*end32 || *end64 || *endf32 || *endf64) return 5;
        parsed32[i] = (int32_t)v32;
        parsed64[i] = (int64_t)v64;
        parsedf32[i] = vf32;
        parsedf64[i] = vf64;
        sum32 += parsed32[i];
        sum64 += parsed64[i];
        sumf32 += (int64_t)(parsedf32[i] * 100000.0f + 0.5f);
        sumf64 += (int64_t)(parsedf64[i] * 100000.0 + 0.5);
      }
    }

    printf("i32_chars=%zu i32_sum=%" PRId64 " i64_chars=%zu i64_sum=%" PRId64
           " f32_chars=%zu f32_scaled_sum=%" PRId64 " f64_chars=%zu f64_scaled_sum=%" PRId64 "\n",
           chars32, sum32, chars64, sum64, charsf32, sumf32, charsf64, sumf64);
    return 0;
}
