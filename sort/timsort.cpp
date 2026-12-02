#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <vector>

constexpr std::size_t N = 10000000;

struct Run {
    std::size_t base;
    std::size_t length;
};

std::size_t minRunLength(std::size_t length) {
    std::size_t remainder = 0;
    while (length >= 64) {
        remainder |= length & 1;
        length >>= 1;
    }
    return length + remainder;
}

void binaryInsertionSort(std::vector<std::int32_t>& values, std::size_t low,
                         std::size_t high, std::size_t start) {
    if (start == low) ++start;
    for (; start < high; ++start) {
        const auto pivot = values[start];
        std::size_t left = low;
        std::size_t right = start;
        while (left < right) {
            const auto middle = left + (right - left) / 2;
            if (pivot < values[middle]) right = middle;
            else left = middle + 1;
        }
        for (auto at = start; at > left; --at) values[at] = values[at - 1];
        values[left] = pivot;
    }
}

std::size_t countRunAndMakeAscending(std::vector<std::int32_t>& values,
                                    std::size_t start) {
    const auto length = values.size();
    if (start + 1 == length) return 1;
    auto end = start + 2;
    if (values[start + 1] < values[start]) {
        while (end < length && values[end] < values[end - 1]) ++end;
        for (auto left = start, right = end - 1; left < right; ++left, --right) {
            std::swap(values[left], values[right]);
        }
    } else {
        while (end < length && values[end] >= values[end - 1]) ++end;
    }
    return end - start;
}

void mergeAt(std::vector<std::int32_t>& values,
             std::vector<std::int32_t>& temporary,
             std::vector<Run>& runs, std::size_t at) {
    const auto base = runs[at].base;
    const auto leftLength = runs[at].length;
    const auto rightLength = runs[at + 1].length;
    const auto rightBase = base + leftLength;
    if (values[rightBase - 1] <= values[rightBase]) {
        runs[at].length += rightLength;
        runs.erase(runs.begin() + at + 1);
        return;
    }

    for (std::size_t index = 0; index < leftLength; ++index) {
        temporary[index] = values[base + index];
    }
    std::size_t left = 0;
    auto right = rightBase;
    const auto end = rightBase + rightLength;
    auto output = base;
    while (left < leftLength && right < end) {
        if (temporary[left] <= values[right]) values[output++] = temporary[left++];
        else values[output++] = values[right++];
    }
    while (left < leftLength) values[output++] = temporary[left++];

    runs[at].length += rightLength;
    runs.erase(runs.begin() + at + 1);
}

void mergeCollapse(std::vector<std::int32_t>& values,
                   std::vector<std::int32_t>& temporary,
                   std::vector<Run>& runs) {
    while (runs.size() > 1) {
        auto n = runs.size() - 2;
        if ((n > 0 && runs[n - 1].length <= runs[n].length + runs[n + 1].length) ||
            (n > 1 && runs[n - 2].length <= runs[n - 1].length + runs[n].length)) {
            if (runs[n - 1].length < runs[n + 1].length) --n;
            mergeAt(values, temporary, runs, n);
        } else if (runs[n].length <= runs[n + 1].length) {
            mergeAt(values, temporary, runs, n);
        } else {
            break;
        }
    }
}

void timSort(std::vector<std::int32_t>& values) {
    if (values.size() < 2) return;
    std::vector<std::int32_t> temporary(values.size());
    std::vector<Run> runs;
    runs.reserve(64);
    const auto minRun = minRunLength(values.size());

    std::size_t start = 0;
    while (start < values.size()) {
        auto runLength = countRunAndMakeAscending(values, start);
        const auto forcedLength = std::min(minRun, values.size() - start);
        if (runLength < forcedLength) {
            binaryInsertionSort(values, start, start + forcedLength, start + runLength);
            runLength = forcedLength;
        }
        runs.push_back({start, runLength});
        mergeCollapse(values, temporary, runs);
        start += runLength;
    }

    while (runs.size() > 1) {
        auto n = runs.size() - 2;
        if (n > 0 && runs[n - 1].length < runs[n + 1].length) --n;
        mergeAt(values, temporary, runs, n);
    }
}

int main() {
    std::vector<std::int32_t> values(N);
    std::int64_t state = 1;
    for (auto& value : values) {
        state = (state * 1103515245 + 12345) % 2147483648;
        value = static_cast<std::int32_t>(state);
    }
    timSort(values);
    for (std::size_t index = 1; index < values.size(); ++index) {
        if (values[index] < values[index - 1]) return 1;
    }
}
