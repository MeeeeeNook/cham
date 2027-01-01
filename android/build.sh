#!/usr/bin/env bash
# Dựng app CHẠM, không cần Gradle hay thư viện ngoài. Cần JDK 17+ và ANDROID_HOME có platforms;android-35, build-tools;35.0.0.
# ./build.sh demo dựng bản chạy thử với chip giả lập, để xem trên máy ảo, ra /tmp/cham-demo.apk.
# Khóa ký nằm ngoài kho mã: đặt CHAM_KEYSTORE và CHAM_KEYPASS. Đổi khóa ký thì phải gỡ app cũ mới cài được bản mới.
set -euo pipefail
cd "$(dirname "$0")"
BT=$ANDROID_HOME/build-tools/35.0.0; JAR=$ANDROID_HOME/platforms/android-35/android.jar; S=app/src/main; O=$(mktemp -d); M=$S/AndroidManifest.xml; X=(); OUT=../public/cham-app.apk
if [ "${1:-}" = demo ]; then M=app/src/demo/AndroidManifest.xml; X=(app/src/demo/java app/src/test/java/vn/cham/ghichip/core/FakeChip.java app/src/test/java/vn/cham/ghichip/core/FakeNtag.java); OUT=/tmp/cham-demo.apk; fi
mkdir -p $O/t $O/c $O/g
javac -encoding UTF-8 -d $O/t $(find $S/java/vn/cham/ghichip/core app/src/test -name '*.java') && java -cp $O/t vn.cham.ghichip.core.Check
$BT/aapt2 compile --dir $S/res -o $O/res.zip
$BT/aapt2 link -o $O/a.apk -I $JAR --manifest $M -A $S/assets --rename-manifest-package vn.cham.app --java $O/g $O/res.zip
javac -encoding UTF-8 --release 11 -Xlint:-options -classpath $JAR -d $O/c $(find $S/java $O/g ${X[@]+"${X[@]}"} -name '*.java')
$BT/d8 --release --min-api 23 --lib $JAR --output $O $(find $O/c -name '*.class')
(cd $O && zip -q -j a.apk classes.dex)
$BT/zipalign -f 4 $O/a.apk $O/b.apk
$BT/apksigner sign --ks "$CHAM_KEYSTORE" --ks-pass env:CHAM_KEYPASS --out $OUT $O/b.apk
rm -f $OUT.idsig
# App đang cài trên máy đọc tệp này để biết có bản mới. min là bản cũ nhất còn chạy đúng với web.
if [ $OUT = ../public/cham-app.apk ]; then
  python3 - "$M" "$OUT" <<'P'
import hashlib, json, re, sys
m = open(sys.argv[1]).read(); b = open(sys.argv[2], 'rb').read(); n = open('CO-GI-MOI.txt').read().strip()
json.dump({'code': int(re.search(r'versionCode="(\d+)"', m)[1]), 'name': re.search(r'versionName="([^"]+)"', m)[1], 'min': 0, 'size': len(b), 'sha256': hashlib.sha256(b).hexdigest(), 'note': n}, open('../public/cham-app.json', 'w'), ensure_ascii=False)
P
fi
$BT/apksigner verify --verbose $OUT | head -4
ls -l $OUT; rm -rf $O
