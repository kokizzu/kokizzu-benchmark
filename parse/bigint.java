import java.math.BigInteger;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;

class BigIntBench {
    static final int COUNT = 496;
    static final int REPETITIONS = 1000;
    static final int[] WIDTHS = {128, 256, 512, 1024, 2048};
    static final int[] PAIR_COUNTS = {256, 128, 64, 32, 16};
    static final BigInteger MOD = BigInteger.valueOf(1_000_000_007L);

    static class Pair {
        final BigInteger a, b;
        Pair(BigInteger a, BigInteger b) { this.a = a; this.b = b; }
    }

    public static void main(String[] args) throws Exception {
        List<String> rows = Files.readAllLines(Paths.get("data/bigint.tsv"));
        if (rows.size() != COUNT) throw new IllegalStateException("wrong bigint input size");
        List<Pair> pairs = new ArrayList<>(COUNT);
        for (String row : rows) {
            String[] fields = row.split("\\t");
            if (fields.length != 2) throw new IllegalStateException("bad bigint row");
            pairs.add(new Pair(new BigInteger(fields[0]), new BigInteger(fields[1])));
        }
        BigInteger[][] sums = new BigInteger[5][4];
        for (int group = 0; group < WIDTHS.length; group++)
            for (int i = 0; i < 4; i++) sums[group][i] = BigInteger.ZERO;
        int offset = 0;
        for (int group = 0; group < WIDTHS.length; group++) {
            for (int repetition = 0; repetition < REPETITIONS; repetition++) {
                for (int i = offset; i < offset + PAIR_COUNTS[group]; i++) {
                    Pair pair = pairs.get(i);
                    BigInteger[] qr = pair.a.divideAndRemainder(pair.b);
                    BigInteger[] values = {pair.a.add(pair.b), pair.a.multiply(pair.b), qr[0], qr[1]};
                    for (int j = 0; j < 4; j++) sums[group][j] = sums[group][j].add(values[j].mod(MOD)).mod(MOD);
                }
            }
            offset += PAIR_COUNTS[group];
        }
        for (int group = 0; group < WIDTHS.length; group++)
            System.out.printf("bits=%d add=%s mul=%s div=%s rem=%s%n", WIDTHS[group], sums[group][0], sums[group][1], sums[group][2], sums[group][3]);
    }
}
