'use strict';
// Emits a standalone Connect IQ project. No Monkey C code or filenames come from text fields or model output.
(function(K) {
  function color(hex,d) {
    if(d.type==='MIP')hex=K.asHex(K.rgb(hex).map(n=>Math.round(n/85)*85));
    return '0x'+hex.slice(1).toUpperCase();
  }
  function source(f,d) {
    const g=K.geom(f,d.size),oled=d.type==='AMOLED',cols=t=>color(t,d);
    const ids=g.kind?K.panelMetrics(f):f.data;
    const ins=g.kind?K.instrumentCode(f,g,cols):null;
    const needHr=ids.includes('hr')&&g.chart?.id!=='hr';
    const bar=g.kind||f.label?'none':f.bar;
    const useActivity=ids.some(a=>['km','kcal','hr','active','floors','steps','goal','climb','resp','stress','recovery','target','remain','downFloors','floorGoal','descent','moderate','vigorous','week','weekPct','weekGoal'].includes(a))||bar==='steps';
    const duet=f.motion==='duet',motion=f.motion&&f.motion!=='off'?K.motionCode(f,g,cols):null;
    const useBattery=ids.includes('battery')||bar==='battery'||duet;
    const useGoal=ids.includes('goal')||bar==='steps'||duet;
    let vars=['_background','_digits'];
    let loads=['_background = WatchUi.loadResource(Rez.Drawables.Dial);','_digits = WatchUi.loadResource(Rez.Fonts.TimeDigits);'];
    for(const [enabled,n,id] of [[g.slots.length||g.zone,'_data','SmallDigits'],[f.date,'_days','DayText'],[oled,'_sleepDigits','SleepDigits']]){
      if(enabled){vars.push(n);loads.push(n+' = WatchUi.loadResource(Rez.Fonts.'+id+');');}
    }
    const a=[];
    const add=(...lines)=>a.push(...lines);
    add('// Generated locally by Keye Dial Studio. Watch face updates follow the system minute tick.',
      'using Toybox.Application;','using Toybox.Graphics;','using Toybox.System;','using Toybox.WatchUi;');
    if(useActivity||duet)add('using Toybox.ActivityMonitor;');
    if(motion)add('using Toybox.Math;');
    if(f.date||g.zone||ids.some(id=>['utc','sunrise','sunset'].includes(id)))add('using Toybox.Time;','using Toybox.Time.Gregorian;');
    add('','class KeyeApp extends Application.AppBase {',
      '    function initialize() { AppBase.initialize(); }',
      '    function getInitialView() { return [new KeyeView()]; }','}',
      '','class KeyeView extends WatchUi.WatchFace {');
    for(const name of vars)add('    private var '+name+';');
    if(oled)add('    private var _sleeping = false;');
    add('','    function initialize() { WatchFace.initialize(); }',
      '    function onLayout(dc) {',...loads.map(l=>'        '+l),'    }');
    if(oled)add('    function onEnterSleep() { _sleeping = true; WatchUi.requestUpdate(); }',
      '    function onExitSleep() { _sleeping = false; WatchUi.requestUpdate(); }');
    if(ins)add(...ins.methods);
    if(motion)add(...motion.methods);
    if(g.slots.length)add('','    private function numberText(n) {',
      '        if (n == null || n < 0) { return "--"; }',
      '        if (n > 99999) { return (n / 1000).toNumber().toString() + "k"; }',
      '        return n.toNumber().toString();','    }');
    if(needHr)add('','    private function readPulse() {',
      '        if (ActivityMonitor has :getHeartRateHistory) {',
      '            var history = ActivityMonitor.getHeartRateHistory(1, true);',
      '            if (history == null) { return "--"; }',
      '            var sample = history.next();',
      '            if (sample != null && sample.heartRate != null && sample.heartRate > 0 && sample.heartRate != ActivityMonitor.INVALID_HR_SAMPLE) {',
      '                return sample.heartRate.toString();','            }','        }','        return "--";','    }');
    add('','    function onUpdate(dc) {',
      '        var now = System.getClockTime();','        var hr = now.hour;');
    if(f.hour12)add('        hr = hr % 12;','        if (hr == 0) { hr = 12; }');
    add('        var hh = hr.format("%02d");','        var mm = now.min.format("%02d");');
    if(oled)add('        if (_sleeping) {',
      '            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);','            dc.clear();',
      '            var phase = now.min % 4;',
      '            var xx = [-'+g.px(.055)+', 0, '+g.px(.055)+', 0];',
      '            var yy = [0, -'+g.px(.07)+', 0, '+g.px(.07)+'];',
      '            dc.setColor(0xBFBFBF, Graphics.COLOR_TRANSPARENT);',
      '            dc.drawText('+g.px(.5)+' + xx[phase], '+(g.px(.5)-Math.floor(g.tiny.h/2))+' + yy[phase], _sleepDigits, hh + ":" + mm, Graphics.TEXT_JUSTIFY_CENTER);',
      '            return;','        }');
    if(useActivity||duet)add('        var info = ActivityMonitor.getInfo();');
    if(useBattery)add('        var battery = System.getSystemStats().battery.toNumber();');
    if(useGoal)add('        var progress = null;',
      '        if (info.steps != null && info.stepGoal != null && info.stepGoal > 0) {',
      '            progress = (100.0 * info.steps / info.stepGoal).toNumber();','        }');
    add('        dc.drawBitmap(0, 0, _background);',
      ...(motion?motion.paint:[]),
      '        dc.setColor('+cols(f.text)+', Graphics.COLOR_TRANSPARENT);',
      '        dc.drawText('+g.digit[0].join(', ')+', _digits, hh, Graphics.TEXT_JUSTIFY_LEFT);');
    if(f.dual)add('        dc.setColor('+cols(f.accent)+', Graphics.COLOR_TRANSPARENT);');
    add('        dc.drawText('+g.digit[1].join(', ')+', _digits, mm, Graphics.TEXT_JUSTIFY_LEFT);');
    if(f.date){
      add('        var dt = Gregorian.info(Time.now(), Time.FORMAT_SHORT);');
      const days=f.dateStyle==='zh'?['ZA','ZB','ZC','ZD','ZE','ZF','ZG']:['SUN','MON','TUE','WED','THU','FRI','SAT'];
      const withDays=['en','zh'].includes(f.dateStyle);
      if(withDays)add('        var names = ['+days.map(x=>'"'+x+'"').join(', ')+'];');
      const elements=(f.dateStyle==='dm'?['day','month']:['month','day']).map(k=>'dt.'+k+'.format("%02d")');
      add('        var dateText = '+(withDays?'names[dt.day_of_week - 1] + " " + ':'')+elements.join(' + "." + ')+';',
        '        dc.setColor('+cols(g.dateColor)+', Graphics.COLOR_TRANSPARENT);',
        '        dc.drawText('+g.cx+', '+(g.dy-Math.floor(g.date.h/2))+', _days, dateText, Graphics.TEXT_JUSTIFY_CENTER);');
    }
    if(needHr)add('        var pulse = readPulse();');
    if(ids.includes('km'))add('        var km = "--";',
      '        if (info.distance != null) {','            var distance = info.distance / 100000.0;',
      '            km = distance < 100 ? distance.format("%.2f") : numberText(distance);','        }');
    if(ids.includes('floors'))add('        var floors = "--";','        if (info has :floorsClimbed) { floors = numberText(info.floorsClimbed); }');
    if(ids.includes('active'))add('        var active = "--";',
      '        if (info has :activeMinutesDay && info.activeMinutesDay != null) { active = numberText(info.activeMinutesDay.total); }');
    if(ins)add(...ins.read,...ins.paint);
    const values={...ins?.values,hr:'pulse',steps:'numberText(info.steps)',battery:'battery.toString() + "%"',kcal:'numberText(info.calories)',km:'km',floors:'floors',goal:'(progress == null ? "--" : numberText(progress) + "%")',active:'active'};
    if(g.slots.length)add('        dc.setColor('+cols(f.text)+', Graphics.COLOR_TRANSPARENT);');
    for(const m of g.slots)add('        dc.drawText('+m.x+', '+(m.y-Math.floor(g.data.h/2))+', _data, '+values[m.id]+', Graphics.TEXT_JUSTIFY_CENTER);');
    if(bar!=='none'){
      const val=bar==='battery'?'battery':'(progress == null ? 0 : progress)';
      add('        var amount = ('+val+' * 16 / 100).toNumber();',
        '        dc.setColor('+cols(f.accent)+', Graphics.COLOR_TRANSPARENT);',
        '        for (var i = 0; i < 16 && i < amount; i += 1) {',
        '            dc.fillRectangle('+g.barX+' + i * '+g.seg+', '+g.barY+', '+(g.seg-g.barGap)+', '+g.barH+');','        }');
    }
    add('    }','}','');
    return a.join('\n');
  }
  function build(project,ref,distinctId) {
    const p=K.fromFile(project),d=K.device(p.device),f=p.faces[p.active];
    if(f.photo&&!ref)throw Error('参考图没有加载完成，请先重新导入');
    const uid=distinctId?K.uuid():p.id.slice(0,-1)+(p.active?'b':'a');
    const metrics=K.panel(f)?K.panelMetrics(f):[];
    const needHistory=metrics.some(k=>K.historyIds.includes(k)),needPosition=metrics.some(k=>K.positionIds.includes(k));
    const permissions=(needHistory?'<iq:uses-permission id="SensorHistory"/>':'')+(needPosition?'<iq:uses-permission id="Positioning"/>':'');
    const manifest=['<?xml version="1.0" encoding="UTF-8"?>','<iq:manifest version="3" xmlns:iq="http://www.garmin.com/xml/connectiq">',
      '  <iq:application id="'+uid+'" type="watchface" name="@Strings.AppName" entry="KeyeApp" launcherIcon="@Drawables.Launcher" minApiLevel="3.1.0">',
      '    <iq:products><iq:product id="'+d.id+'"/></iq:products>',
      permissions?'    <iq:permissions>'+permissions+'</iq:permissions>':'    <iq:permissions/>','    <iq:languages><iq:language>eng</iq:language></iq:languages>','    <iq:barrels/>','  </iq:application>','</iq:manifest>',''].join('\n');
    const res=K.exportResources(f,d,ref);
    const short='Keye '+(p.active?'B':'A')+' '+uid.slice(0,4).toUpperCase();
    const xml=['<?xml version="1.0" encoding="UTF-8"?>','<resources>',
      '  <string id="AppName">'+short+'</string>',
      '  <bitmap id="Launcher" filename="Launcher.png" />',
      '  <bitmap id="Dial" filename="Dial.png" dithering="none" />'];
    for(const key of Object.keys(res))if(key.endsWith('.fnt'))xml.push('  <font id="'+key.slice(0,-4)+'" filename="'+key+'" />');
    xml.push('</resources>','');
    const files={'manifest.xml':manifest,'monkey.jungle':'project.manifest = manifest.xml\n',
      'source/Keye.mc':source(f,d),'resources/resources.xml':xml.join('\n')};
    for(const [name,content] of Object.entries(res))files['resources/'+name]=content;
    const note=['# '+short,'','Target: '+d.name+' ('+d.id+'), '+d.size+' × '+d.size+', '+d.type+'.',
      'Generated with Keye Dial Studio.','',
      'Install this device in Garmin Connect IQ SDK Manager. Use a personal signing key. Do not publish it.',
      'From this directory, run:', '','    monkeyc -f monkey.jungle -d '+d.id+' -y /path/to/developer_key.der -o KEYE.prg -r',
      '','Run the Connect IQ Simulator first, then use a debug build (omit -r) and:', '',
      '    monkeydo KEYE.prg '+d.id,'','For sideloading, copy the PRG to GARMIN/APPS on the matching device, then disconnect safely and select '+short+'.',
      'The desktop preview uses illustrative activity data. The watch reads system data. Missing measurements appear as --.',
      ...(f.motion!=='off'?['Dynamic rim: '+f.motion+'. Uses the system minute tick. Disabled in AMOLED sleep mode.']:[]),
      ...(K.panel(f)?['Instrument: '+K.panel(f).name+'. The watch uses cached weather if present. No network calls or GPS recording.',
        'Missing history and unsupported metrics stay blank or show --. Weather is in Celsius, hPa and m/s. Distances are in km; altitude in metres.',
        ...(needHistory?['SensorHistory permission is requested for selected elevation, Body Battery or SpO2 readings.']:[]),
        ...(needPosition?['Positioning permits sunrise and sunset calculations using the cached weather station position. This face does not start GPS.']:[]),
        ...(f.panel==='flight'?['Second time: '+K.zoneName(f.zone)+', fixed offset without DST.']:[])]:[]),
      'Time and data are bitmap fonts. License files for the included font subsets are in licenses/.',''];
    files['README.md']=note.join('\n');
    return {id:d.id,short,uid,files,font:f.font};
  }
  Object.assign(K,{build,source});
})(window.K);
