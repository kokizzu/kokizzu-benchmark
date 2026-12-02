// map.dart
const MAX_DATA = 1230000;
final i2ch = ['0','1','2','3','4','5','6','7','8','9','a','B','c','D','e','F'];
int get_first_digit(int d) {
	while(d > 10) d = d ~/ 10;
	return d;
}
String to_rhex(int v) {
	var hex = '';
	while(v>0) {
		hex += i2ch[v%16].toString();
		v = v ~/ 16;
	}
	return hex;
}
bool add_or_inc(Map<String, int> m, String key, int set, int inc) {
	final current = m[key];
	if(current == null) {
		m[key] = set;
		return false;
	}
	m[key] = current + inc;
	return true;
}
void main() {
	final Map<String, int> m = <String, int>{};
	int dup1 = 0, dup2 = 0, dup3 = 0;
	for(var z=MAX_DATA;z>0;--z) {
		int val2 = MAX_DATA-z;
		int val3 = MAX_DATA*2-z;
		String key1 = z.toString();
		String key2 = val2.toString();
		String key3 = to_rhex(val3);
		if(add_or_inc(m,key1,z,val2)) ++dup1;
		if(add_or_inc(m,key2,val2,val3)) ++dup2;
		if(add_or_inc(m,key3,val3,z)) ++dup3;
	}
	print('$dup1 $dup2 $dup3');
	int total = 0, verify = 0, count = 0;
	void iterate(String key, int val) {
		total = (total + get_first_digit(val)).toInt();
		verify = (verify + key.length).toInt();
		count += 1;	
	}
	m.forEach(iterate);
	print('$total $verify $count');
}
