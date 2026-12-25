"""模擬 Quest 3 與螢幕預覽，走完兩種結局、所有錯誤選項與重來。
用法：python3 -m http.server 8791，再 python3 -u tools/shake_test.py [截圖資料夾] [out|hot|hand|hand2|smoke|pc|pc7|sit|legs|legs2|look|gear|jump]
十三段互不相干，可以同時各跑一段；不寫就依序全跑。"""
import os, sys, pathlib
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'shots'); OUT.mkdir(exist_ok=True)
MODE = sys.argv[2] if len(sys.argv) > 2 else 'all'
URL = os.environ.get('XR_URL', 'http://localhost:8791/') + 'index.html#debug'
SETUP = (pathlib.Path(__file__).parent / 'vendor/iwer.min.js').read_text() + """
;window.dev=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:false});dev.installRuntime({forceInstall:true});dev.position.set(0,1.6,0);dev.quaternion.set(0,1,0,0);  /* 面向房間裡面 */
"""
HELP = """()=>{const T=__g.THREE,v=a=>new T.Vector3(...a),loc=a=>v(a).sub(__g.rig.position);  // 世界座標 → 玩家座標
const q=(f,t)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(f,t,v([0,1,0])));
window.head=()=>__g.camera.getWorldPosition(new T.Vector3()).toArray();
window.look=to=>{const f=v([dev.position.x,dev.position.y,dev.position.z]),r=q(f,loc(to));dev.quaternion.set(r.x,r.y,r.z,r.w);};
window.aim=(to,from)=>{const h=head(),f=loc(from||[h[0]+.12,h[1]-.25,h[2]]),r=q(f,loc(to)),c=dev.controllers.right;c.position.set(f.x,f.y,f.z);c.quaternion.set(r.x,r.y,r.z,r.w);};
window.trig=x=>dev.controllers.right.updateButtonValue('trigger',x);
window.wp=o=>o.getWorldPosition(new T.Vector3()).toArray();window.pt=id=>{const p=__g.panel.point(id);return p&&p.toArray();};}"""
n = 0; ERR = []
def ok(name, c, extra=''):
    global n; print(('通過 ' if c else '失敗 ') + name, '' if c else extra, flush=True)
    if not c: print('程式錯誤：', ERR[:4]); raise SystemExit(1)
    n += 1
with sync_playwright() as p:
    b = p.chromium.launch(args=[*(['--use-angle=metal', '--enable-gpu'] if sys.platform == 'darwin' else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    def page(xr, sit=False):
        pg = b.new_page(viewport={'width': 1180, 'height': 760}); pg.on('pageerror', lambda e: ERR.append(str(e)[:160])); pg.on('console', lambda m: ERR.append(m.text[:160]) if m.type == 'error' else None)
        if xr: pg.add_init_script(SETUP)
        pg.goto(URL); pg.wait_for_selector('body[data-ready]'); pg.evaluate(HELP); return pg
    def until(pg, cur, mode, t=15000):
        try: pg.wait_for_function(f"__g.cur==='{cur}'&&__g.mode==='{mode}'", timeout=t)
        except Exception: ok(f'等待 {cur}/{mode}', False, pg.evaluate('[__g.cur,__g.mode,__g.where]'))
        pg.wait_for_timeout(700)
    ev = lambda pg, s: pg.evaluate(s)

    for T in [m for m in ('out', 'hot') if MODE in ('all', m)]:
        pg = page(True); sm = T == 'hot'; W = pg.wait_for_timeout; shot = lambda k: pg.screenshot(path=OUT / f'xr_{T}_{k}.png')
        def click(): ev(pg, 'trig(1)'); W(200); ev(pg, 'trig(0)'); W(300)
        def btn(i):
            for _ in range(3): ev(pg, f"look(pt('{i}'))"); W(700)
            ev(pg, f"aim(pt('{i}'))"); W(250); click()
        def goal(h):  # 轉身看著目標
            for _ in range(2): ev(pg, f'look(wp(__g.room.{h}))'); W(300)
        def step(h):  # 看著目標，往那邊真的走 50 公分
            goal(h); ev(pg, f"{{const a=head(),b=wp(__g.room.{h}),x=b[0]-a[0],z=b[2]-a[2],l=Math.hypot(x,z);dev.position.x+=x/l*.5;dev.position.z+=z/l*.5;}}"); W(100); ev(pg, f'look(wp(__g.room.{h}))')
        def obj(o): ev(pg, f'look(wp({o}))'); W(400); ev(pg, f'aim(wp({o}))'); W(300); click()
        pg.evaluate(f"__g.force({{side:{-1 if sm else 1},door:'{'hot' if sm else 'safe'}',out:true}})"); pg.click('#xr'); until(pg, 'checkin', 'checkin'); W(700)
        ok(f'[{T}] 進入 VR，站在房門前', ev(pg, "__g.where") == 'door' and ev(pg, '__g.renderer.xr.isPresenting')); ev(pg, 'look([-.35,1.5,-2.3])'); W(500); shot('0_map'); W(700); ok(f'[{T}] 走近看逃生圖會被記下來', ev(pg, '__g.seen.map') == 1)
        btn('ready'); until(pg, 'q1', 'ask'); ev(pg, 'look([-1,.9,-1.6])'); W(600); shot('1_shake'); print('   繪製次數', ev(pg, '__g.renderer.info.render.calls'), '三角形', ev(pg, '__g.renderer.info.render.triangles'))
        if not sm:
            btn('o0'); ok('[out] 往外跑＝嚴重錯誤', ev(pg, '__g.mode') == 'wrong'); shot('1_wrong'); w = ev(pg, '__g.wrongs'); btn('again'); until(pg, 'q1', 'ask'); ok('[out] 從第 1 題重來', ev(pg, '__g.wrongs') == w)
            W(6000); ok('[out] 過了 5 秒還有時間', ev(pg, '__g.wrongs') == w); W(5000); ok('[out] 10 秒沒決定會扣一次', ev(pg, '__g.wrongs') == w + 1)
        ev(pg, 'dev.position.y=.95'); until(pg, 'q2', 'ask'); ok(f'[{T}] 真的蹲下就躲進桌下', ev(pg, 'head()[1]') < .66, ev(pg, 'head()')); ev(pg, 'look(wp(__g.room.legHit))'); W(500); shot('2_under')
        ev(pg, 'aim(wp(__g.room.legHit))'); W(300); ev(pg, 'trig(1)'); W(1500); ok(f'[{T}] 握住桌腳計時中', ev(pg, '__g.mode') == 'do'); shot('2_hold')
        if not sm: ev(pg, 'dev.position.y=1.55'); W(6500); ok('[out] 站起來不計時', ev(pg, '__g.cur') == 'q2' and ev(pg, '__g.mode') == 'do'); ev(pg, 'dev.position.y=.95')
        until(pg, 'q4', 'ask'); ev(pg, 'trig(0);dev.position.y=1.6'); W(500); ok(f'[{T}] 回到站立高度', abs(ev(pg, 'head()[1]') - 1.6) < .05); ev(pg, 'look([-1,.6,-.1])'); W(500); shot('4_dark')
        if sm: obj('__g.room.lighterHit'); ok('[hot] 點打火機＝嚴重錯誤', ev(pg, '__g.mode') == 'wrong'); btn('again'); until(pg, 'q4', 'ask')
        obj('__g.room.torchHit'); ok(f'[{T}] 拿到手電筒', ev(pg, '__g.has.torch'), ev(pg, '[__g.mode,__g.has]')); obj('__g.room.shoeHit'); ok(f'[{T}] 穿上鞋子', ev(pg, '__g.has.shoes'), ev(pg, '[__g.mode,__g.has]')); W(1300); ok(f'[{T}] 火警響起', ev(pg, '__g.alarming')); shot('5_alarm')
        until(pg, 'q6', 'ask'); ev(pg, 'look([-.35,1.1,-2.3])'); W(400); shot('6_door'); ok(f'[{T}] 考方向前逃生圖已收起', not ev(pg, '__g.room.mapG.visible'))
        if sm: btn('o0'); W(1500); shot('6_wrong'); ok('[hot] 直接開門＝嚴重錯誤', ev(pg, '__g.mode') == 'wrong'); btn('again'); until(pg, 'q6', 'ask'); ok('[hot] 碰門之前看不出門燙', ev(pg, '__g.room.S.hot') == 0 and ev(pg, '__g.room.S.wisp') == 0)
        ev(pg, 'aim([-.35,1.1,-2.4],[-.35,1.1,-2.15])'); W(2500); ok(f'[{T}] 手靠近門板', ev(pg, '__g.mode') == ('move' if sm else 'open')); ev(pg, 'look([-.35,1.2,-2.3])'); W(400); shot('6_checked')
        if not sm: obj('__g.room.doorHit')
        if sm:
            ok('[hot] 門板泛紅而且門沒有開', ev(pg, '__g.room.S.hot') == 1 and ev(pg, '__g.room.door.rotation.y') == 0)
            until(pg, 'q7b', 'do'); shot('7_free'); ok('[hot] 第 7 題沒有選項卡', not ev(pg, '__g.panel.data.btns?.length'))
            obj('__g.room.handleHit'); pg.wait_for_function("__g.mode==='wrong'"); ok('[hot] 開門＝逃生失敗', ev(pg, '__g.panel.data.tag') == '逃生失敗'); shot('7_open'); btn('again'); until(pg, 'q7b', 'do')
            goal('bathHit'); shot('7_look_bath'); W(1200); ok('[hot] 只轉頭看浴室不會過去', ev(pg, '__g.where') == 'door'); step('bathHit'); pg.wait_for_function("__g.where==='bath'", timeout=5000); W(2600); shot('7_bath'); pg.wait_for_function("__g.mode==='wrong'"); W(400); shot('7_bath_fail'); ok('[hot] 真的踏步進浴室＝逃生失敗', ev(pg, '__g.panel.data.tag') == '逃生失敗'); btn('again'); until(pg, 'q7b', 'do')
            w = ev(pg, '__g.wrongs'); step('winHit'); pg.wait_for_function("__g.where==='window'&&__g.mode==='wrong'", timeout=5000); ok('[hot] 沒塞門縫先到窗邊：提醒但不扣星', ev(pg, '__g.wrongs') == w); W(500); btn('cont'); until(pg, 'q7b', 'do'); ok('[hot] 回到門邊', ev(pg, '__g.where') == 'door')
            obj('__g.room.towelHit'); W(500); ok('[hot] 毛巾在手上，還沒塞', ev(pg, '__g.room.towel.position.y') > .3 and ev(pg, '__g.panel.data.act').startswith('拿到毛巾') and ev(pg, '__g.mode') == 'do'); shot('7_hold'); ev(pg, 'dev.position.y=1.0;aim([-.35,.05,-2.3],[-.35,.3,-2.1])'); W(1200); ev(pg, 'look([-.35,.2,-2.3])'); W(300); shot('7_towel'); ok('[hot] 彎腰把毛巾塞到門縫', ev(pg, '__g.room.towel.position.y') < .1 and ev(pg, '__g.mode') == 'do'); ev(pg, 'dev.position.y=1.6'); W(300)
            goal('winHit'); shot('7_look_win'); step('winHit'); pg.wait_for_function("__g.where==='window'&&__g.mode==='do'", timeout=5000); W(900); ev(pg, 'look([-1.6,1.1,1.2])'); W(500); shot('8_window'); obj('__g.room.phoneHit'); W(800); ok('[hot] 拿到手機，還沒打', ev(pg, '__g.mode') == 'do'); ev(pg, '{const h=head();aim([h[0],h[1]+.5,h[2]-1],[h[0]+.12,h[1]-.05,h[2]])}'); W(500); ok('[hot] 舉到耳邊就打 119', ev(pg, '__g.panel.data.tag') == '119'); shot('8_call'); until(pg, 'q8', 'do'); ok('[hot] 打完 119 進到窗邊抉擇，沒有選項卡', not ev(pg, '__g.panel.data.btns?.length'))
            ev(pg, 'look([-1.9,1.4,1.5])'); W(400); shot('8_smoke'); obj('__g.room.ext.sashHit'); W(700); ok('[hot] 窗外有煙，一開窗就灌進來', ev(pg, '__g.panel.data.result') == '煙從窗外灌進來。'); shot('8_smokein'); W(900); obj('__g.room.ext.sashHit'); W(700); ok('[hot] 關得回去', ev(pg, '__g.room.ext.winS.open') < .1)
            w = ev(pg, '__g.wrongs'); obj('__g.room.ext.boxHit'); W(500); obj('__g.room.ext.sashHit'); W(900); ev(pg, "__g.do8('arm')"); W(300); ok('[hot] 下面有煙還用緩降機：扣星並退回窗邊', ev(pg, '__g.wrongs') == w + 1 and '濃煙' in ev(pg, '__g.panel.data.result') and not ev(pg, '__g.E.box')); W(1000); obj('__g.room.ext.sashHit'); W(500)
            ev(pg, '__g.room.ext.winS.truck=.8'); pg.wait_for_function('__g.E.ready', timeout=12000); ev(pg, 'look([-1.9,1.4,1.5])'); W(500); shot('8_ladder'); ev(pg, "__g.do8('help')")
        else:
            until(pg, 'q7a', 'ask'); W(600); ev(pg, 'look([-.35,.4,-3.7])'); W(500); shot('7_hall'); obj('__g.room.arrows[0].hit'); pg.wait_for_function("__g.mode==='wrong'"); W(600); ok('[out] 走錯邊到電梯', ev(pg, '__g.where') == 'end'); ev(pg, 'look([-7.6,1.4,-3.4])'); W(500); shot('7_elev')
            btn('cont'); pg.wait_for_function("__g.where==='hall'&&__g.mode==='do'"); W(900); obj('__g.room.arrows[1].hit'); pg.wait_for_function("__g.mode==='stairs'"); W(900); ev(pg, 'look(wp(__g.panel.g))'); W(500); shot('8_wallet'); w = ev(pg, '__g.wrongs')
            goal('doorHit'); W(3000); ok('[out] 只回頭看，不算回去拿', ev(pg, '__g.mode') == 'stairs'); step('doorHit'); pg.wait_for_function("__g.mode==='wrong'", timeout=6000); W(1500); ev(pg, 'look(wp(__g.panel.g))'); W(600); shot('8_back'); ok('[out] 往回踏一步＝跑回去拿，扣一次', ev(pg, '__g.wrongs') == w + 1 and '錢包' in ev(pg, '__g.panel.data.result'))
            btn('again'); pg.wait_for_function("__g.mode==='stairs'", timeout=8000); W(900); ok('[out] 回到安全梯門口重新選，煙散掉', ev(pg, "__g.where==='end'&&__g.cur==='qw'&&__g.room.S.smoke===0&&__g.has.shoes")); ev(pg, 'look([7.6,1.5,-3.26])'); W(500); shot('8_stairs'); obj('__g.room.stairHit')
        pg.wait_for_function("__g.mode==='end'", timeout=30000); W(1300); ev(pg, 'look(wp(__g.panel.g))'); W(700); shot('9_end'); ok(f'[{T}] 走到結局', True)
        btn('replay'); until(pg, 'checkin', 'checkin'); btn('stop'); ok(f'[{T}] 按一次不會離開', not pg.is_visible('#start')); btn('stop'); W(800); ok(f'[{T}] 再按一次「離開遊戲」回到開始畫面', pg.is_visible('#start') and '已經離開' in pg.inner_text('#msg')); pg.close()

    if MODE in ('all', 'pc'):
        pg = page(False); W = pg.wait_for_timeout; ok('電腦沒有 VR 時按鈕停用', not pg.is_enabled('#xr')); pg.screenshot(path=OUT / 'pc_0_start.png')
        def at(e):
            x, y = pg.evaluate("e=>{const v=new __g.THREE.Vector3(...eval(e)).project(__g.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}", e); return x, y
        def clk(e): x, y = at(e); pg.mouse.move(x, y); W(150); pg.mouse.click(x, y); W(500)
        bt = lambda i: clk(f"pt('{i}')")
        ev(pg, '__g.force({side:-1,door:"safe"})'); pg.check('#mute'); pg.click('#desk'); until(pg, 'checkin', 'checkin'); pg.screenshot(path=OUT / 'pc_1_map.png'); bt('ready'); until(pg, 'q1', 'ask'); pg.screenshot(path=OUT / 'pc_2_shake.png')
        bt('o2'); ok('門框＝一般錯誤，扣星後繼續', ev(pg, '__g.mode') == 'wrong'); bt('cont'); ok('繼續後請學生蹲下', ev(pg, '__g.mode') == 'do'); pg.click('#crouch'); until(pg, 'q2', 'ask'); pg.screenshot(path=OUT / 'pc_3_under.png')
        x, y = at('wp(__g.room.legHit)'); pg.mouse.move(x, y); pg.mouse.down(); until(pg, 'q4', 'ask'); pg.mouse.up(); pg.screenshot(path=OUT / 'pc_4_dark.png'); clk('wp(__g.room.shoeHit)'); clk('wp(__g.room.torchHit)'); ok('滑鼠拿齊兩樣', ev(pg, '__g.has.shoes&&__g.has.torch'), ev(pg, '__g.has'))
        until(pg, 'q6', 'ask'); bt('o1'); clk('[-.45,1.0,-2.3]'); ok('點門板檢查', ev(pg, '__g.mode') == 'open'); clk('[-.45,1.0,-2.3]'); until(pg, 'q7a', 'ask'); pg.screenshot(path=OUT / 'pc_5_hall.png')
        clk('wp(__g.room.arrows[0].hit)'); pg.wait_for_function("__g.mode==='stairs'"); W(700); pg.screenshot(path=OUT / 'pc_6_stairs.png'); clk("pt('back')"); pg.wait_for_function("__g.mode==='wrong'"); W(700); clk("pt('again')"); pg.wait_for_function("__g.mode==='stairs'"); W(900); ok('滑鼠：回去拿會重來', ev(pg, '__g.cur') == 'qw'); clk('wp(__g.room.stairHit)'); pg.wait_for_function("__g.mode==='end'"); W(1200); pg.screenshot(path=OUT / 'pc_7_end.png'); ok('滑鼠走到結局', True); pg.close()
    HAND = '''()=>{const T=__g.THREE;window.R=()=>__g.pointers.find(p=>p.src&&p.src.hand&&p.src.handedness==='right');window.H=dev.hands.right;
      window.frames=n=>new Promise(r=>{const s=__g.renderer.xr.getSession();const f=()=>n--?s.requestAnimationFrame(f):r();f();});
      window.hw=k=>R().hand[k].clone().add(__g.rig.position);
      window.put=async(k,to,n=4)=>{for(let i=0;i<n;i++){const c=hw(k),p=H.position;p.set(p.x+to[0]-c.x,p.y+to[1]-c.y,p.z+to[2]-c.z);await frames(3);}return hw(k).distanceTo(new T.Vector3(...to));};
      window.front=(id,d)=>{const m=__g.panel.mesh,n=new T.Vector3(0,0,1).transformDirection(m.matrixWorld);return __g.panel.point(id).addScaledVector(n,d).toArray();};
      window.pokeAt=async(id)=>{await put('tip',front(id,.08));const a=front(id,.08),b=front(id,-.004);for(let i=1;i<=6;i++)await put('tip',a.map((v,j)=>v+(b[j]-v)*i/6),1);await frames(14);};
      window.away=async()=>{const h=head();await put('tip',[h[0]+.25,h[1]-.7,h[2]-.1]);};window.ppos=()=>__g.panel.g.position.toArray();}'''
    def handpage(door, high=False):
        pg = page(True); high and pg.check('#high'); pg.evaluate("dev.primaryInputMode='hand'"); pg.evaluate(f'__g.force({{side:1,door:"{door}"}})'); pg.click('#xr'); until(pg, 'checkin', 'checkin'); pg.evaluate(HAND); pg.wait_for_function('R()&&R().hand.ok'); return pg
    moved = lambda a, b: max(abs(x - y) for x, y in zip(a, b))
    if MODE in ('all', 'hand'):
        # 徒手：只用食指點、手碰，全程不捏合
        pg = handpage('hot', True); W = pg.wait_for_timeout; shot = lambda k: pg.screenshot(path=OUT / f'hand_{k}.png')
        a = ev(pg, 'ppos()'); d = ev(pg, "__g.panel.g.position.distanceTo(new __g.THREE.Vector3(...head()))"); ok(f'說明板伸手點得到（{d:.2f} 公尺）', d < .6)
        for to in ('[-1,1.2,-2]', '[.6,1.4,-2]', '[-.4,.6,-2.3]'): ev(pg, f'look({to})'); W(500)
        ok('轉頭看四周，選單不會動', moved(a, ev(pg, 'ppos()')) < .001); ev(pg, "look(pt('ready'))"); ev(pg, "put('tip',front('ready',.05))"); W(500); shot('0_hover'); ok('手指停在按鈕前面不算', ev(pg, '__g.mode') == 'checkin')
        ev(pg, "pokeAt('ready')"); until(pg, 'q1', 'ask'); ok('食指點一下按鈕', True); ev(pg, 'away()'); ev(pg, 'look([-1,.9,-1.6])'); W(400); a = ev(pg, 'ppos()'); ev(pg, "look(pt('o2'))"); W(600); shot('1_ask'); ok('地震中轉頭找答案，選單不會動', moved(a, ev(pg, 'ppos()')) < .001)
        ev(pg, "pokeAt('o0')"); W(300); ok('點到的就是要選的答案', ev(pg, '__g.mode') == 'wrong' and ev(pg, '__g.panel.data.tag') == '這個選擇很危險', ev(pg, '__g.panel.data')); W(500); ok('手指還插在板子上不會連點', ev(pg, '__g.mode') == 'wrong'); ev(pg, "pokeAt('again')"); until(pg, 'q1', 'ask')
        ev(pg, 'away()'); ev(pg, 'dev.position.y=.95'); until(pg, 'q2', 'ask'); ev(pg, 'look(wp(__g.room.legHit))'); ev(pg, '{const l=wp(__g.room.legHit);put("grasp",[l[0]-.06,.4,l[2]+.06])}'); W(1500); shot('2_leg'); ok('手扶著桌腳就開始計時，不用捏合', ev(pg, '__g.mode') == 'do' and not ev(pg, 'R().hand.closed'))
        ev(pg, 'H.connected=false'); W(500); ev(pg, 'H.connected=true'); until(pg, 'q4', 'ask'); ok('手短暫看不到也能完成', True); ev(pg, 'dev.position.y=1.6'); W(300); ev(pg, 'away()'); ev(pg, 'look([-.75,.4,-.1])'); W(500); shot('4_items')
        ev(pg, 'put("grasp",wp(__g.room.torchHit))'); W(700); ok('手碰到手電筒就拿起來', ev(pg, '__g.has.torch')); ev(pg, 'dev.position.y=1.0;look(wp(__g.room.shoeHit))'); ev(pg, 'put("grasp",wp(__g.room.shoeHit))'); W(700); ok('蹲下碰到鞋子就穿上', ev(pg, '__g.has.shoes')); ev(pg, 'dev.position.y=1.6'); ev(pg, 'away()')
        until(pg, 'q6', 'ask'); ev(pg, 'look([-.35,1.2,-2.3])'); W(400); shot('6_door'); ev(pg, 'put("tip",[-.5,1.2,-2.2])'); W(1700); shot('6_hot'); ok('手靠近門板就檢查到燙', ev(pg, '__g.room.S.hot') == 1); ev(pg, 'away()'); until(pg, 'q7b', 'do')
        ev(pg, 'put("tip",wp(__g.room.handleHit))'); W(900); ok('手只是掠過門把，不會誤判成開門', ev(pg, '__g.mode') == 'do'); ev(pg, 'look(wp(__g.room.towelHit))'); ev(pg, 'put("grasp",wp(__g.room.towelHit))'); W(700); ev(pg, 'put("grasp",[-.7,1.1,-1.95])'); W(200); shot('7_towel'); ok('手碰到毛巾就拿起來', ev(pg, '__g.panel.data.act').startswith('拿到毛巾'))
        ev(pg, 'dev.position.y=1.0;look([-.35,.1,-2.3])'); ev(pg, 'put("grasp",[-.4,.2,-2.1])'); W(1000); shot('7_seal'); ok('彎腰把毛巾塞到門縫', ev(pg, '__g.room.towel.position.y') < .1); ev(pg, 'dev.position.y=1.6'); ev(pg, 'away()')
        ev(pg, "{look(wp(__g.room.winHit));const a=head(),b=wp(__g.room.winHit),x=b[0]-a[0],z=b[2]-a[2],l=Math.hypot(x,z);dev.position.x+=x/l*.5;dev.position.z+=z/l*.5;}"); W(60); ev(pg, 'look(wp(__g.room.winHit))'); pg.wait_for_function("__g.where==='window'&&__g.mode==='do'", timeout=6000); W(700)
        ev(pg, 'look(wp(__g.room.phoneHit))'); ev(pg, 'put("grasp",wp(__g.room.phoneHit))'); W(700); shot('8_phone'); ok('手碰到手機就拿起來', ev(pg, '__g.panel.data.act').startswith('把手機')); ev(pg, '{const h=head();put("grasp",[h[0]+.12,h[1]-.04,h[2]])}'); W(500); ok('舉到耳邊就打 119', ev(pg, '__g.panel.data.tag') == '119'); ev(pg, 'away()')
        pg.wait_for_function("__g.mode==='end'", timeout=15000); W(1000); ok('勾選略過高處：打完 119 直接到結局，全程沒有捏合', ev(pg, '__g.cur') == 'q7b'); shot('9_end'); pg.close()
    if MODE in ('all', 'hand2'):
        # 徒手：安全局的門把、走廊踏步、推安全梯門；檢查門時不會誤點選項
        pg = handpage('safe'); W = pg.wait_for_timeout; shot = lambda k: pg.screenshot(path=OUT / f'hand2_{k}.png')
        ev(pg, "__g.setup('q6')"); until(pg, 'q6', 'ask'); ev(pg, 'away()'); ev(pg, 'look([-.35,1.2,-2.3])'); ev(pg, 'put("tip",[-.5,1.2,-2.2])'); W(1700); ok('伸手摸門時沒有誤點選項', ev(pg, '__g.mode') == 'open', ev(pg, '[__g.mode,__g.panel.data.tag]')); W(300); shot('6_open')
        ev(pg, 'put("grasp",wp(__g.room.handleHit))'); W(600); ok('手握到門把就開門', ev(pg, '__g.mode') == 'move'); ev(pg, 'away()'); until(pg, 'q7a', 'ask'); ev(pg, 'look([-.35,1.3,-3.7])'); W(400); shot('7_hall'); h = ev(pg, 'head()')
        ev(pg, f'look([7,1.4,{h[2]}])'); W(900); ok('走廊只轉頭不會過去，也看不到遠處的安全梯燈牌', ev(pg, '__g.where') == 'hall' and not ev(pg, '__g.room.sign.visible')); shot('7_right'); ev(pg, 'dev.position.x+=.5'); pg.wait_for_function("__g.mode==='stairs'", timeout=12000); W(700); ok('往右踏一步走到安全梯', ev(pg, '__g.where') == 'end'); ev(pg, 'look(wp(__g.room.stairHit))'); W(300); shot('8_stairs')
        ev(pg, '{const s=wp(__g.room.stairHit);put("tip",[s[0]-.05,1.2,s[2]])}'); W(700); pg.wait_for_function("__g.mode==='end'", timeout=16000); ok('伸手推開安全梯的門', True)
        for q, m in (('checkin', 'checkin'), ('q1', 'ask'), ('q2', 'ask'), ('q4', 'ask'), ('q6', 'ask'), ('q7a', 'ask'), ('q7b', 'do')):
            ev(pg, f"__g.setup('{q}')"); until(pg, q, m); ok(f'{q} 畫面上有離開遊戲', ev(pg, "!!__g.panel.point('stop')"))
        ev(pg, "__g.setup('q4')"); until(pg, 'q4', 'ask'); ev(pg, 'away()'); ev(pg, 'look(wp(__g.room.lighterHit))'); ev(pg, 'put("grasp",wp(__g.room.lighterHit))'); W(900); ok('手只是碰到打火機不算選它', ev(pg, '__g.mode') == 'ask'); ev(pg, 'H.updatePinchValue(1)'); W(500); ok('真的拿起打火機才算', ev(pg, '__g.mode') == 'wrong'); ev(pg, 'H.updatePinchValue(0)'); ev(pg, 'away()'); W(300)
        ev(pg, "look(pt('stop'))"); W(300); ev(pg, "pokeAt('stop')"); W(700); shot('9_sure'); ok('手指點一次、還沒收回，不會離開', not pg.is_visible('#start') and ev(pg, '__g.panel.asking')); ev(pg, 'away()'); W(6500); ok('6 秒沒再按就取消', not ev(pg, '__g.panel.asking')); shot('9_stop')
        ev(pg, "pokeAt('stop')"); ev(pg, "(()=>{pokeAt('stop').catch(()=>{});return 0;})()"); W(2500); ok('徒手點兩次就離開遊戲', pg.is_visible('#start') and not ev(pg, '__g.renderer.xr.isPresenting')); pg.screenshot(path=OUT / 'hand2_9_left.png'); pg.close()
    if MODE in ('all', 'smoke'):
        # 門縫有煙：直接從第 6 題開始
        pg = page(True); W = pg.wait_for_timeout; shot = lambda k: pg.screenshot(path=OUT / f'xr_smoke_{k}.png')
        def go(o): ev(pg, f'look({o})'); W(700); ev(pg, f'look({o})'); W(500); ev(pg, f'aim({o})'); W(300); ev(pg, 'trig(1)'); W(200); ev(pg, 'trig(0)'); W(300)
        ev(pg, '__g.force({side:1,door:"smoke"})'); pg.click('#xr'); until(pg, 'checkin', 'checkin'); ev(pg, "__g.setup('q6')"); until(pg, 'q6', 'ask'); W(1500); ev(pg, 'look([-.35,.5,-2.3])'); W(500); shot('6_door'); ok('[smoke] 還沒碰門就看得到門縫的煙', ev(pg, '__g.room.S.wisp') == 1 and ev(pg, '__g.room.S.hot') == 0)
        ev(pg, 'aim([-.35,1.1,-2.4],[-.35,1.1,-2.15])'); W(1700); ev(pg, 'look([-.35,1.1,-2.3])'); W(400); shot('6_checked'); until(pg, 'q7b', 'do'); ok('[smoke] 沒有開門就進到第 7 題', ev(pg, '__g.room.door.rotation.y') == 0)
        W(15500); go('wp(__g.room.bathHit)'); pg.wait_for_function("__g.where==='bath'", timeout=5000); ok('[smoke] 空間不夠時，15 秒後可以用指的', True); pg.wait_for_function("__g.mode==='wrong'"); W(500); go("pt('again')"); until(pg, 'q7b', 'do'); ok('[smoke] 重來後煙還在門縫', ev(pg, '__g.room.S.wisp') == 1 and not ev(pg, '__g.room.bath.visible'))
        ev(pg, "__g.force({side:1,door:'safe'});__g.newRound()"); until(pg, 'checkin', 'checkin'); ev(pg, "__g.setup('q6')"); until(pg, 'q6', 'ask'); go("pt('o0')"); go("pt('again')"); until(pg, 'q6', 'ask'); ok('[smoke] 安全局直接開門後，重來時門縫有煙', ev(pg, '__g.door') == 'smoke' and ev(pg, '__g.room.S.wisp') == 1)
        c = ev(pg, "(()=>{__g.force(null);const c={};for(let i=0;i<300;i++){__g.newRound();c[__g.door]=(c[__g.door]||0)+1;}return c})()"); ok(f'三種狀況隨機出現 {c}', len(c) == 3 and min(c.values()) > 60, c); pg.close()
    if MODE in ('all', 'pc7'):
        # 滑鼠：門縫有煙，浴室失敗一次後完成
        pg = page(False); W = pg.wait_for_timeout
        def c7(e, yaw=None, pitch=-.2):
            if yaw is not None: ev(pg, f'__g.camera.rotation.set({pitch},{yaw},0)'); W(250)
            x, y = pg.evaluate("e=>{const v=new __g.THREE.Vector3(...eval(e)).project(__g.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}", e); pg.mouse.move(x, y); W(150); pg.mouse.click(x, y); W(500)
        ev(pg, '__g.force({side:1,door:"smoke"})'); pg.click('#desk'); until(pg, 'checkin', 'checkin'); ev(pg, "__g.setup('q6')"); until(pg, 'q6', 'ask'); c7("pt('o1')"); c7('[-.45,1.0,-2.3]'); until(pg, 'q7b', 'do')
        c7('wp(__g.room.bathHit)', 3.5); pg.wait_for_function("__g.where==='bath'"); W(3500); pg.screenshot(path=OUT / 'pc7_bath.png'); pg.wait_for_function("__g.mode==='wrong'"); c7("pt('again')"); until(pg, 'q7b', 'do'); ok('[pc7] 滑鼠點浴室＝逃生失敗後重來', True)
        c7('wp(__g.room.towelHit)', .5); W(900); ok('[pc7] 塞住門縫後煙停了', ev(pg, '__g.room.S.wisp') == 0); ev(pg, '__g.camera.rotation.set(-.1,3.14,0)'); W(300); pg.screenshot(path=OUT / 'pc7_room.png'); c7('wp(__g.room.winHit)', 2.7); pg.wait_for_function("__g.where==='window'&&__g.mode==='do'"); W(500); c7('wp(__g.room.phoneHit)'); until(pg, 'q8', 'do'); pg.screenshot(path=OUT / 'pc7_window.png')
        c7("pt('a_jump')"); pg.wait_for_function("__g.mode==='wrong'"); W(800); pg.screenshot(path=OUT / 'pc7_jump.png'); ok('[pc7] 往下跳＝嚴重錯誤，沒有墜落畫面', '6 樓' in ev(pg, '__g.panel.data.result') and ev(pg, '__g.rig.position.y') == 0)
        c7("pt('look')"); until(pg, 'checkin', 'checkin'); ok('[pc7] 可以回到剛入住再看一次', True); c7("pt('ready')"); until(pg, 'q8', 'do'); ok('[pc7] 看完房間回到原本那一題', True)
        c7("pt('a_wave')"); ok('[pc7] 揮手電筒被看見', ev(pg, '__g.panel.data.result') == '樓下的人看見你了！'); pg.wait_for_function('__g.room.ext.winS.truck>0', timeout=8000); ev(pg, '__g.room.ext.winS.truck=.5'); c7("pt('a_jump')"); pg.wait_for_function("__g.mode==='wrong'"); W(600); ok('[pc7] 氣墊沒充飽就跳＝嚴重錯誤', '氣墊' in ev(pg, '__g.panel.data.result')); c7("pt('again')"); until(pg, 'q8', 'do')
        c7("pt('a_wave')"); pg.wait_for_function('__g.room.ext.winS.truck>0', timeout=8000); ev(pg, '__g.room.ext.winS.truck=.95'); pg.wait_for_function('__g.E&&__g.E.ready', timeout=8000); W(300); c7("pt('a_help')"); pg.wait_for_function("__g.mode==='end'", timeout=15000); W(1200); ok('[pc7] 等到雲梯，走到結局', ev(pg, '__g.panel.data.title').startswith('房內待救')); c7("pt('review')"); pg.screenshot(path=OUT / 'pc7_review.png'); ok('[pc7] 結尾回顧入住時注意到什麼', '沒有注意到' in ev(pg, '__g.panel.data.result')); pg.close()
    if MODE in ('all', 'look'):
        # 入住：徒手自由觀察、選鞋；戴上時面向門，也會變成面向房間裡面
        pg = page(True); W = pg.wait_for_timeout; ev(pg, 'dev.quaternion.set(0,.2,0,.98)'); W(200); pg.click('#xr'); until(pg, 'checkin', 'checkin'); ok('不管人面向哪裡，一開始都面向房間裡面', ev(pg, '__g.camera.getWorldDirection(new __g.THREE.Vector3()).z') > .95); pg.close()
        pg = handpage('safe'); W = pg.wait_for_timeout; shot = lambda k: pg.screenshot(path=OUT / f'look_{k}.png'); ev(pg, 'away()'); ev(pg, 'look([-.2,1.2,2])'); W(1200); shot('0_start'); ok('一開始沒有逃生提示，也還沒看到逃生圖', '逃生' not in ev(pg, '__g.panel.data.body') and not ev(pg, '__g.seen.map'))
        for _ in range(2): ev(pg, 'look(wp(__g.room.winHit))'); W(300)
        ok('只看窗戶不會過去', ev(pg, '__g.where') == 'door'); ev(pg, '{const a=head(),b=wp(__g.room.winHit),x=b[0]-a[0],z=b[2]-a[2],l=Math.hypot(x,z);dev.position.x+=x/l*.5;dev.position.z+=z/l*.5;}'); W(60); ev(pg, 'look(wp(__g.room.winHit))'); pg.wait_for_function("__g.where==='window'&&__g.mode==='checkin'", timeout=6000); W(500); ev(pg, 'look([-1.7,1.45,1.3])'); pg.wait_for_function('__g.seen.win', timeout=4000); W(300); shot('1_win'); ok('走到窗邊，看到窗戶的說明', True)
        a = ev(pg, 'ppos()'); ev(pg, 'look([-1.5,.5,2.1])'); pg.wait_for_function('__g.seen.gear', timeout=4000); W(300); shot('2_gear'); ok('低頭看到緩降機，選單沒有移動', moved(a, ev(pg, 'ppos()')) < .001)
        ev(pg, "__g.visit('desk')"); pg.wait_for_function("__g.where==='desk'&&__g.mode==='checkin'"); W(500); ev(pg, 'look(wp(__g.room.torchHit))'); ev(pg, 'put("grasp",wp(__g.room.torchHit))'); W(700); ok('碰到手電筒會記下來', ev(pg, '__g.seen.torch') == 1); ev(pg, 'away()'); W(1500); shot('3_desk')
        ev(pg, "look(pt('ready'))"); W(300); ev(pg, "pokeAt('ready')"); until(pg, 'q1', 'ask'); ok('自己決定什麼時候放行李', True); ev(pg, "__g.setup('q4')"); until(pg, 'q4', 'ask'); ev(pg, 'away()'); ev(pg, 'dev.position.y=1.0;look(wp(__g.room.slipHit))'); W(300); shot('4_shoes'); w = ev(pg, '__g.wrongs'); ev(pg, 'put("grasp",wp(__g.room.slipHit))'); W(900); shot('4_slip'); ok('拿到藍白拖：扣一顆星，鞋子放回去', ev(pg, '__g.wrongs') == w + 1 and not ev(pg, '__g.has.shoes') and '腳趾' in ev(pg, '__g.panel.data.result')); W(3000); ok('同一雙拿著不放，不會一直扣', ev(pg, '__g.wrongs') == w + 1)
        ev(pg, 'away()'); ev(pg, 'look(wp(__g.room.shoeHit))'); ev(pg, 'put("grasp",wp(__g.room.shoeHit))'); W(700); ok('改拿運動鞋就過關', ev(pg, '__g.has.shoes')); pg.close()
    if MODE in ('all', 'gear'):
        # 徒手把緩降機從頭做到落地；沒鎖緊、沒束緊都出不去
        pg = handpage('hot'); W = pg.wait_for_timeout; shot = lambda k: pg.screenshot(path=OUT / f'gear_{k}.png'); ev(pg, 'dev.hands.left.connected=false'); ev(pg, "__g.force({side:1,door:'hot',out:false});__g.newRound()"); until(pg, 'checkin', 'checkin'); ev(pg, "__g.setup('q8')"); until(pg, 'q8', 'do'); E = '__g.room.ext.'
        def tch(o, k=None, wait=700): ev(pg, f'look(wp({E}{o}))'); W(150); ev(pg, f'put("grasp",wp({E}{o}))'); W(wait); k and ok(k[0], ev(pg, k[1]), ev(pg, '[__g.E,__g.panel.data]')); ev(pg, 'away()'); W(150)
        tch('sashHit', ('手一推，窗戶就開', '__g.room.ext.winS.openTo==1')); W(600); tch('boxHit', ('打開箱子', '!!__g.E.box')); shot('1_box'); tch('armHit', ('拉出支架', '!!__g.E.arm')); W(900); tch('devHit', ('掛上掛勾', '!!__g.E.hung')); W(500); ev(pg, 'look([-1.7,1.3,1.8])'); W(300); shot('2_hung')
        tch('reelHit'); ok('沒往下看，不能丟繩盤', not ev(pg, '__g.E.reel')); ev(pg, '{const h=head();dev.position.x+=-1.6-h[0];}'); W(100); ev(pg, 'look([-3,-3,1.6])'); W(900); shot('3_down'); ev(pg, '{const h=head();dev.position.x+=-1.2-h[0];}'); W(100); tch('reelHit', ('往下看過才丟繩盤', '!!__g.E.reel')); ev(pg, 'look(wp(__g.room.ext.loopHit))'); ev(pg, 'put("grasp",wp(__g.room.ext.loopHit))'); W(600); ev(pg, '{const h=head();put("grasp",[h[0]+.1,h[1]+.12,h[2]-.1])}'); W(500); ok('安全索舉過頭才套得上', ev(pg, '__g.E.worn') == 1); ev(pg, 'away()'); ev(pg, 'look([-2.5,1,1.6])'); W(400); shot('4_worn')
        out = "{const h=head();dev.position.x+=-1.72-h[0];}"; back = "{const h=head();dev.position.x+=-1.2-h[0];}"
        ev(pg, out); W(400); ok('掛勾沒鎖緊，出不去', ev(pg, '__g.where') == 'window' and '掛勾' in ev(pg, '__g.panel.data.result')); ev(pg, back); W(300); tch('nutHit', ('鎖緊掛勾', '!!__g.E.lock')); ev(pg, out); W(400); ok('安全索沒束緊，出不去', ev(pg, '__g.where') == 'window' and '束緊' in ev(pg, '__g.panel.data.result')); ev(pg, back); W(300)
        ev(pg, 'look([-2.5,1.2,1.5])'); W(300); ev(pg, 'put("grasp",wp(__g.room.ext.chestHit))'); W(700); ok('摸胸前的扣環束緊', ev(pg, '__g.E.tight') == 1); ev(pg, 'away()'); ev(pg, out); pg.wait_for_function("__g.where==='out'&&__g.mode==='do'", timeout=5000); W(1200); ok('還沒面向牆壁，不會下降', ev(pg, '__g.E.stage') == 'out'); ok('從窗外看不到走廊飄在外面', not ev(pg, '__g.room.hall.visible'))
        ev(pg, '{const h=head();put("tip",[h[0]-.1,h[1]-.7,h[2]+.2])}'); W(200); ev(pg, 'look([-1,1.5,1.5])'); W(700); ok('面向牆壁但手沒碰牆，也不會下降', ev(pg, '__g.E.stage') == 'out'); shot('5_wall'); ev(pg, 'put("grasp",[-1.92,1.35,1.5])'); pg.wait_for_function("__g.E.stage==='down'&&__g.mode==='do'", timeout=5000); W(300); shot('6_descend'); ev(pg, '{const h=head();put("tip",[h[0]+.2,h[1]+.3,h[2]])}'); W(3200); ok('手舉高會被提醒，而且先不下降', ev(pg, '__g.E.hop') == 0 and '手放下來' in ev(pg, '__g.panel.data.result')); ev(pg, 'away()')
        pg.wait_for_function("__g.mode==='end'", timeout=20000); W(800); ok('平安到地面', ev(pg, '__g.panel.data.title').startswith('平安到地面') and ev(pg, '__g.rig.position.y') == 0); pg.close()
    if MODE in ('all', 'jump'):
        # 徒手：探頭看不算跳；真的踏出去才算。揮手電筒求救；煙往下積要壓低；開著有煙的窗太久會失敗
        pg = handpage('hot'); W = pg.wait_for_timeout; shot = lambda k: pg.screenshot(path=OUT / f'jump_{k}.png'); ev(pg, "__g.force({side:1,door:'hot',out:false});__g.newRound()"); until(pg, 'checkin', 'checkin'); ev(pg, "__g.setup('q8')"); until(pg, 'q8', 'do'); ev(pg, "__g.do8('sash')"); W(900); ev(pg, 'look([-3,.5,1.5])'); mv = lambda x: (ev(pg, '{const h=head();dev.position.x+=(%s)-h[0];}' % x), W(500))
        mv(-1.7); shot('0_lean'); ok('探頭往外看，不算跳下去', ev(pg, '__g.mode') == 'do'); mv(-1.98); pg.wait_for_function("__g.mode==='wrong'", timeout=4000); W(900); shot('1_fail'); ok('真的往外踏出去＝嚴重錯誤，畫面留在房間裡', ev(pg, '__g.rig.position.y') == 0 and '6 樓' in ev(pg, '__g.panel.data.result')); ev(pg, "look(pt('again'))"); W(400); ev(pg, "pokeAt('again')"); until(pg, 'q8', 'do')
        ev(pg, 'look([-3,1.2,1.5])'); ev(pg, 'dev.hands.left.position.set(dev.position.x-.2,1.2,dev.position.z-.35);dev.hands.left.quaternion.copy?.(dev.quaternion)'); W(400); ok('手拿著不動，不算揮', not ev(pg, '__g.E.sig'))
        ev(pg, '(async()=>{const p=dev.hands.left.position,z=p.z;for(let i=0;i<150&&!__g.E.sig;i++){p.set(p.x,p.y,z+Math.sin(i*.35)*.2);await frames(1);}})()'); ok('朝窗外揮手電筒，被樓下看見', bool(ev(pg, '__g.E.sig')), ev(pg, '[__g.E,__g.has]'))
        pg.wait_for_function('__g.room.ext.winS.truck>0', timeout=8000); shot('2_truck'); ok('消防隊喊先不要跳', '先不要跳' in ev(pg, '__g.panel.data.result')); ev(pg, '__g.room.ext.winS.truck=.97;__g.do8("sash")'); pg.wait_for_function('__g.E.ready', timeout=6000); ev(pg, 'look([-2.4,1.5,1.6])'); W(500); shot('3_ladder'); ev(pg, 'put("grasp",[-1.72,1.2,1.62])'); pg.wait_for_function("__g.mode==='end'", timeout=8000); ok('伸手給消防員就獲救', True)
        ev(pg, "__g.force({side:1,door:'hot',out:true});__g.newRound()"); until(pg, 'checkin', 'checkin'); ev(pg, "__g.setup('q8')"); until(pg, 'q8', 'do'); ev(pg, 'away()'); ev(pg, '__g.E.t=48'); W(4500); shot('4_low'); ok('煙往下積，提醒壓低身體', ev(pg, '__g.panel.data.act') == '煙往下積了，壓低身體。', ev(pg, '[__g.panel.data,__g.room.ext.winS]'))
        ev(pg, "__g.setup('q8')"); until(pg, 'q8', 'do'); ev(pg, "__g.do8('sash')"); W(800); ev(pg, '__g.E.openT=14'); pg.wait_for_function("__g.mode==='wrong'", timeout=5000); W(500); ok('窗外有煙還一直開著窗＝失敗', '灌進來' in ev(pg, '__g.panel.data.result')); pg.close()
    if MODE in ('all', 'sit'):
        # 不方便蹲下：選了正確答案就直接躲進桌下
        clk = lambda e: (lambda v: (pg.mouse.click(*v), pg.wait_for_timeout(500)))(pg.evaluate("e=>{const v=new __g.THREE.Vector3(...eval(e)).project(__g.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}", e))
        pg = page(False); W = pg.wait_for_timeout; pg.check('#sit'); pg.click('#desk'); until(pg, 'checkin', 'checkin'); clk("pt('ready')"); until(pg, 'q1', 'ask'); clk("pt('o1')"); until(pg, 'q2', 'ask'); ok('不方便蹲下也能過第 1 題', True); pg.close()
    if MODE in ('all', 'legs', 'legs2'):
        # 四支桌腳：徒手（legs）或手把（legs2），抓哪一支都要能撐到搖晃停止
        xr2 = MODE == 'legs2'; name = '手把' if xr2 else '徒手'
        if xr2: pg = page(True); pg.evaluate('__g.force({side:1,door:"safe"})'); pg.click('#xr'); until(pg, 'checkin', 'checkin')
        else: pg = handpage('safe')
        W = pg.wait_for_timeout; ev(pg, 'dev.position.y=.95'); L = '__g.room.legHits[%d]'; names = ['靠牆、靠門', '靠牆、靠窗', '外側、靠門', '外側、靠窗']
        for i in range(4):
            ev(pg, "__g.setup('q2')"); until(pg, 'q2', 'ask'); W(500)
            if not xr2: ev(pg, 'away()')
            if i == 0 and not xr2:
                ev(pg, "look(pt('o1'))"); W(300); ev(pg, "put('tip',front('o1',.06))"); W(900); ok('手停在選單前，不會被當成抓桌腳', ev(pg, '__g.mode') == 'ask'); ev(pg, 'away()')
            ev(pg, f'look(wp({L % i}))'); W(500)
            if xr2:
                ev(pg, f'aim(wp({L % i}))'); W(300); ev(pg, 'trig(1)')
            else: ev(pg, '{const l=wp(%s);put("grasp",[l[0]+.05,.4,l[2]])}' % (L % i))
            W(1300); go = ev(pg, "__g.mode") == 'do'; pg.screenshot(path=OUT / f'{MODE}_{i}.png'); until(pg, 'q4', 'ask'); ok(f'{name}抓「{names[i]}」的桌腳，撐到搖晃停止', go and ev(pg, '__g.cur') == 'q4')
            if xr2: ev(pg, 'trig(0)')
        pg.close()
    ok('沒有程式錯誤', not ERR, ERR[:5]); b.close()
print(f'全部通過，共 {n} 項')
