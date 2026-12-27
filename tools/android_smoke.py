"""Installs the app on a running emulator, plays, closes it completely, and checks that the balance is still there."""
import os,re,subprocess,sys,time
import xml.etree.ElementTree as ET
P='com.funmoney.casino';os.makedirs('shots',exist_ok=True)
def adb(*a,text=True):return subprocess.run(['adb',*a],capture_output=True,text=text,timeout=120).stdout
def shot(n):open(f'shots/{n}.png','wb').write(adb('exec-out','screencap','-p',text=False))
def nodes():
    for _ in range(12):
        adb('shell','uiautomator','dump','/sdcard/u.xml');x=adb('exec-out','cat','/sdcard/u.xml')
        try:r=[((n.get('text')or n.get('content-desc')or'').strip(),n.get('bounds')) for n in ET.fromstring(x[x.index('<?xml'):x.rindex('>')+1]).iter('node')]
        except Exception:r=[]
        if any(t for t,_ in r):return r
        time.sleep(3)
    return []
def tap(label):
    for t,b in sorted(nodes(),key=lambda x:x[0]!=label): # an exact match first
        if t==label or t.startswith(label+' '):
            a=list(map(int,re.findall(r'\d+',b)));adb('shell','input','tap',str((a[0]+a[2])//2),str((a[1]+a[3])//2));return
    shot('missing');fail(f'no "{label}" on the screen: {[t for t,_ in nodes() if t][:40]}')
class GoogleUpdate(Exception):pass
def fail(m):
    log=adb('logcat','-d')
    # Android closes apps that use Google's font service when Google Play services updates itself, as a new virtual phone
    # soon does. That isn't a crash, but the balance has to survive it, so the app is opened again and checked.
    if re.search(r'Killing \d+:'+re.escape(P)+r'.*depends on provider com\.google\.android\.gms',log):raise GoogleUpdate
    open('shots/logcat.txt','w').write(log);shot('failed');print('FAIL:',m)
    print('\n'.join([l for l in log.splitlines() if re.search(r'FATAL|Uncaught|Capacitor|Killing|WIN DEATH|Force removing|Fatal signal|lowmemorykiller|has died|AndroidRuntime: (Process|java|\tat|Caused)|'+re.escape(P),l)][-90:]));pictures();sys.exit(1)
def pictures(): # small copies in the build log, for when the files can't be downloaded
    import base64,io,glob
    from PIL import Image
    for f in sorted(glob.glob('shots/*.png')):
        im=Image.open(f).convert('RGB');im.thumbnail((300,660));b=io.BytesIO();im.save(b,'JPEG',quality=60);print(f'PICTURE {os.path.basename(f)} {base64.b64encode(b.getvalue()).decode()}')
def back(): # Back must lead to the lobby, however slow the phone
    adb('shell','input','keyevent','BACK')
    for _ in range(12):
        time.sleep(1.5);n=[t for t,_ in nodes()]
        if 'ATM' in n and 'Ledger' in n and 'Back to the casino floor' not in n:return
    fail('Back did not lead to the lobby')
def start():adb('shell','am','start','-W','-n',P+'/.MainActivity');time.sleep(12)
def worth():
    tap('Ledger');time.sleep(2);shot('ledger');v=[int(t[1:].replace(',','')) for t,_ in nodes() if re.fullmatch(r'\$[\d,]+',t)];back()
    return v[0] if v else fail('no balance in the ledger')
adb('shell','settings','put','global','hide_error_dialogs','1') # the virtual phone's own hiccups, not ours
time.sleep(20)
print(subprocess.run(['adb','install','-r','FunMoneyCasino.apk'],capture_output=True,text=True).stdout);adb('logcat','-c');start();shot('1-lobby')
def ready(): # reels stopped and no free spins left
    for _ in range(40):
        n=[t for t,_ in nodes()]
        if 'Spin' in n:return
        if any(t.startswith('Free spin') for t in n):tap('Free spin')
        elif 'Fun Money Casino' in n and 'Search' in n:fail('the app closed')
        time.sleep(3)
def play(first):
    if first and worth()!=200:fail('a new player should have $200')
    tap('Slots');time.sleep(2)
    for i in range(6):ready();tap('Spin');time.sleep(5)
    ready();shot('2-slots');back();shot('3-back')
    if P not in next((l for l in adb('shell','dumpsys','activity','activities').splitlines() if 'esumedActivity' in l),''):fail('Back left the app instead of the table')
    a=worth();adb('shell','am','force-stop',P);time.sleep(2);start();shot('4-reopened');b=worth();print('before closing',a,'after reopening',b)
    if a!=b:fail(f'balance was {a}, now {b}')
    for g,s in[('Blackjack','5'),('Poker','6'),('Roulette','7'),('Craps','8'),('Bầu Cua','9')]:
        tap(g)
        for _ in range(6): # the table's own help button shows that it is open
            time.sleep(2)
            if any(t=='What pays' for t,_ in nodes()):break
        else:fail(f'{g} did not open')
        shot(f'{s}-{g.split()[0]}');back()
for n in range(4):
    try:play(n==0);break
    except GoogleUpdate:
        adb('logcat','-c');start();v=worth();print(f'Google Play services updated and Android closed the app; it reopened with ${v}')
        if not 100<v<20000:fail(f'balance was lost: {v}')
else:fail('closed too many times')
log=adb('logcat','-d');open('shots/logcat.txt','w').write(log)
bad=[l for l in log.splitlines() if re.search(r'AndroidRuntime: Process: '+re.escape(P)+r'|(chromium|Capacitor/Console).*Uncaught',l)]
if bad or not adb('shell','pidof',P).strip():fail('the app crashed: '+' '.join(bad[:3]))
pictures();print('PASS')
