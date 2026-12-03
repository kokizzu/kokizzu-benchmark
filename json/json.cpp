#include <boost/json.hpp>
#include <array>
#include <cstdint>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

namespace json = boost::json;

struct NestedRecord {
    bool enabled{};
    std::string label;
    double ratio{};
    std::array<std::int32_t, 3> values{};
};

struct Record {
    bool active{};
    std::int32_t count{};
    float fraction32{};
    double fraction64{};
    std::int64_t id{};
    std::string label;
    NestedRecord nested;
    bool hasNullable{};
    std::int32_t nullable{};
    std::array<std::int64_t, 4> samples{};
    std::array<std::string, 3> tags{};
};

struct Input {
    std::string expectedBoostJson;
    Record record;
    json::object map;
};

constexpr std::size_t recordCount = 10000;
constexpr std::size_t rounds = 100;

std::string padded(std::uint64_t value, int width) {
    std::ostringstream out;
    out << std::setw(width) << std::setfill('0') << value;
    return out.str();
}

Record recordFor(std::uint64_t seed, std::size_t index) {
    const double fraction = static_cast<double>(2 * (seed % 8) + 1);
    Record value;
    value.active = (seed & 1) != 0;
    value.count = static_cast<std::int32_t>(seed % 2000001) - 1000000;
    value.fraction32 = static_cast<float>(fraction / 16.0);
    value.fraction64 = fraction / 32.0;
    value.id = static_cast<std::int64_t>(seed % 9000000000000000ULL);
    value.label = "rec-" + padded(index, 5) + "-" + padded(seed % 97, 2);
    value.nested = {
        (seed & 2) != 0,
        "nest-" + padded(seed % 9973, 4) + "-" + padded(index % 31, 2),
        fraction / 64.0,
        {static_cast<std::int32_t>(seed % 997), static_cast<std::int32_t>(seed / 7 % 997), static_cast<std::int32_t>(seed / 73 % 997)},
    };
    value.hasNullable = seed % 4 != 0;
    value.nullable = static_cast<std::int32_t>(seed % 65536);
    value.samples = {static_cast<std::int64_t>(seed % 100000), static_cast<std::int64_t>(seed / 11 % 100000),
                     static_cast<std::int64_t>(seed / 113 % 100000), static_cast<std::int64_t>(seed / 997 % 100000)};
    value.tags = {"tag-" + padded(seed % 97, 2), "tag-" + padded(index % 31, 2), "tag-" + padded(seed / 17 % 89, 2)};
    return value;
}

json::object mapFor(const Record& value) {
    json::array nestedValues{value.nested.values[0], value.nested.values[1], value.nested.values[2]};
    json::object nested{{"enabled", value.nested.enabled}, {"label", value.nested.label}, {"ratio", value.nested.ratio}, {"values", std::move(nestedValues)}};
    json::array samples{value.samples[0], value.samples[1], value.samples[2], value.samples[3]};
    json::array tags{value.tags[0], value.tags[1], value.tags[2]};
    json::value nullable = value.hasNullable ? json::value(value.nullable) : json::value(nullptr);
    return {{"active", value.active}, {"count", value.count}, {"fraction32", static_cast<double>(value.fraction32)},
            {"fraction64", value.fraction64}, {"id", value.id}, {"label", value.label}, {"nested", std::move(nested)},
            {"nullable", std::move(nullable)}, {"samples", std::move(samples)}, {"tags", std::move(tags)}};
}

bool sameRecord(const Record& a, const Record& b) {
    return a.active == b.active && a.count == b.count && a.fraction32 == b.fraction32 && a.fraction64 == b.fraction64 &&
           a.id == b.id && a.label == b.label && a.hasNullable == b.hasNullable && (!a.hasNullable || a.nullable == b.nullable) &&
           a.nested.enabled == b.nested.enabled && a.nested.label == b.nested.label && a.nested.ratio == b.nested.ratio &&
           a.nested.values == b.nested.values && a.samples == b.samples && a.tags == b.tags;
}

Record recordFromJson(const json::object& object) {
    Record value;
    value.active = object.at("active").as_bool();
    value.count = static_cast<std::int32_t>(object.at("count").as_int64());
    value.fraction32 = static_cast<float>(object.at("fraction32").as_double());
    value.fraction64 = object.at("fraction64").as_double();
    value.id = object.at("id").as_int64();
    value.label = object.at("label").as_string().c_str();
    const auto& nested = object.at("nested").as_object();
    value.nested.enabled = nested.at("enabled").as_bool();
    value.nested.label = nested.at("label").as_string().c_str();
    value.nested.ratio = nested.at("ratio").as_double();
    const auto& nestedValues = nested.at("values").as_array();
    for (std::size_t i = 0; i < 3; ++i) value.nested.values[i] = static_cast<std::int32_t>(nestedValues[i].as_int64());
    const auto& nullable = object.at("nullable");
    value.hasNullable = !nullable.is_null();
    if (value.hasNullable) value.nullable = static_cast<std::int32_t>(nullable.as_int64());
    const auto& samples = object.at("samples").as_array();
    for (std::size_t i = 0; i < 4; ++i) value.samples[i] = samples[i].as_int64();
    const auto& tags = object.at("tags").as_array();
    for (std::size_t i = 0; i < 3; ++i) value.tags[i] = tags[i].as_string().c_str();
    return value;
}

std::vector<Input> readInputs() {
    std::ifstream file("data/records.tsv");
    if (!file) throw std::runtime_error("cannot open data/records.tsv");
    std::vector<Input> inputs;
    inputs.reserve(recordCount);
    std::string line;
    std::size_t index = 0;
    while (std::getline(file, line)) {
        const auto tab = line.find('\t');
        if (tab == std::string::npos) throw std::runtime_error("invalid JSON fixture row");
        const auto seed = std::stoull(line.substr(0, tab));
        const std::string expected = line.substr(tab + 1);
        const std::string expectedBoostJson = json::serialize(json::parse(expected));
        Record value = recordFor(seed, index++);
        inputs.push_back({expectedBoostJson, value, mapFor(value)});
    }
    return inputs;
}

int main(int argc, char** argv) {
    if (argc != 2 || (std::string(argv[1]) != "map" && std::string(argv[1]) != "record")) throw std::runtime_error("expected map or record mode");
    const std::string mode = argv[1];
    const auto inputs = readInputs();
    if (inputs.size() != recordCount) throw std::runtime_error("wrong JSON fixture row count");
    std::uint64_t jsonBytes = 0;
    std::uint64_t verified = 0;
    for (std::size_t round = 0; round < rounds; ++round) {
        for (const auto& item : inputs) {
            std::string jsonText;
            jsonText.clear();
            if (mode == "map") {
                const json::object& source = item.map;
                jsonText = json::serialize(source);
                if (jsonText != item.expectedBoostJson) throw std::runtime_error("map serialization mismatch");
                jsonBytes += jsonText.size();
                ++verified;
                const std::string wire = jsonText;
                jsonText.clear();
                json::object target;
                target = json::parse(wire).as_object();
                if (target != source) throw std::runtime_error("map deserialization mismatch");
                ++verified;
            } else {
                const Record& source = item.record;
                const json::object sourceJson = mapFor(source);
                jsonText = json::serialize(sourceJson);
                if (jsonText != item.expectedBoostJson) throw std::runtime_error("record serialization mismatch");
                jsonBytes += jsonText.size();
                ++verified;
                const std::string wire = jsonText;
                jsonText.clear();
                Record target{};
                target = recordFromJson(json::parse(wire).as_object());
                if (!sameRecord(source, target)) throw std::runtime_error("record deserialization mismatch");
                ++verified;
            }
        }
    }
    const auto operations = inputs.size() * rounds;
    if (verified != operations * 2) throw std::runtime_error("verification operation count mismatch");
    std::cout << "kind=" << mode << " records=" << inputs.size() << " rounds=" << rounds << " operations=" << operations
              << " json_bytes=" << jsonBytes << " verified=" << verified << '\n';
}
