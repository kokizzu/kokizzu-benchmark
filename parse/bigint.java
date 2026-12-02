import java.math.BigInteger;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;

class BigIntBench {
    static final int COUNT = 1000;
    static final int BATCHES = 16;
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
        BigInteger[] sums = new BigInteger[4];
        for (int batch = 0; batch < BATCHES; batch++) {
            for (int i = 0; i < 4; i++) sums[i] = BigInteger.ZERO;
            for (Pair pair : pairs) {
                BigInteger[] qr = pair.a.divideAndRemainder(pair.b);
                BigInteger[] values = {pair.a.add(pair.b), pair.a.multiply(pair.b), qr[0], qr[1]};
                for (int i = 0; i < 4; i++) sums[i] = sums[i].add(values[i].mod(MOD)).mod(MOD);
            }
        }
        System.out.printf("add=%s mul=%s div=%s rem=%s%n", sums[0], sums[1], sums[2], sums[3]);
    }
}
