#include <array>
#include <charconv>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <string>

constexpr int count = 10000;
constexpr int batches = 16;

template <typename T>
std::string integerText(T value) {
    char buffer[32];
    auto result = std::to_chars(buffer, buffer + sizeof buffer, value);
    if (result.ec != std::errc{}) std::abort();
    return {buffer, result.ptr};
}

template <typename T>
std::string floatText(T value) {
    char buffer[32];
    auto result = std::to_chars(buffer, buffer + sizeof buffer, value, std::chars_format::fixed, 5);
    if (result.ec != std::errc{}) std::abort();
    return {buffer, result.ptr};
}

int main() {
    std::ifstream input("data/conversions.tsv");
    std::array<int32_t, count> values32{};
    std::array<int64_t, count> values64{};
    std::array<uint32_t, count> scaled{};
    for (int i = 0; i < count; ++i) {
        if (!(input >> values32[i] >> values64[i] >> scaled[i])) return 2;
    }

    std::array<std::string, count> text32, text64, textf32, textf64;
    size_t chars32 = 0, chars64 = 0, charsf32 = 0, charsf64 = 0;
    int64_t sum32 = 0, sum64 = 0, sumf32 = 0, sumf64 = 0;
    for (int batch = 0; batch < batches; ++batch) {
      chars32 = chars64 = charsf32 = charsf64 = 0;
      sum32 = sum64 = sumf32 = sumf64 = 0;
      for (int i = 0; i < count; ++i) {
        text32[i] = integerText(values32[i]);
        text64[i] = integerText(values64[i]);
        textf32[i] = floatText(static_cast<float>(scaled[i]) / 100000.0f);
        textf64[i] = floatText(static_cast<double>(scaled[i]) / 100000.0);
        chars32 += text32[i].size(); chars64 += text64[i].size();
        charsf32 += textf32[i].size(); charsf64 += textf64[i].size();
      }
      for (int i = 0; i < count; ++i) {
        int32_t p32; int64_t p64; float pf32; double pf64;
        auto r32 = std::from_chars(text32[i].data(), text32[i].data() + text32[i].size(), p32);
        auto r64 = std::from_chars(text64[i].data(), text64[i].data() + text64[i].size(), p64);
        auto rf32 = std::from_chars(textf32[i].data(), textf32[i].data() + textf32[i].size(), pf32, std::chars_format::fixed);
        auto rf64 = std::from_chars(textf64[i].data(), textf64[i].data() + textf64[i].size(), pf64, std::chars_format::fixed);
        if (r32.ec != std::errc{} || r32.ptr != text32[i].data() + text32[i].size() ||
            r64.ec != std::errc{} || r64.ptr != text64[i].data() + text64[i].size() ||
            rf32.ec != std::errc{} || rf32.ptr != textf32[i].data() + textf32[i].size() ||
            rf64.ec != std::errc{} || rf64.ptr != textf64[i].data() + textf64[i].size()) return 3;
        sum32 += p32; sum64 += p64;
        sumf32 += static_cast<int64_t>(pf32 * 100000.0f + 0.5f);
        sumf64 += static_cast<int64_t>(pf64 * 100000.0 + 0.5);
      }
    }

    std::cout << "i32_chars=" << chars32 << " i32_sum=" << sum32
              << " i64_chars=" << chars64 << " i64_sum=" << sum64
              << " f32_chars=" << charsf32 << " f32_scaled_sum=" << sumf32
              << " f64_chars=" << charsf64 << " f64_scaled_sum=" << sumf64 << '\n';
}
