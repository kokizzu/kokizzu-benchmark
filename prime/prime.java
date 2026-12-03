import java.util.*;
class prime {
	public static void main(String[] args) {
		ArrayList<Integer> res = new ArrayList<Integer>();
		int last = 3;
		res.add(last);
		while(true) {
			last = last + 2;
			boolean prime = true;
			for(int v : res) {
				if(v*v>last) break;
				if(last%v == 0) {
					prime = false;
					break;
				}
			}
			if(prime) {
				res.add(last);
				if(res.size()%100000 == 0) System.out.println(last);
				if(last>24999999) break;
			}
		}
	}
}