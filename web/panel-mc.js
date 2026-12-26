'use strict';
// Code is emitted only for the selected fields. Illustrative sensor values live solely in panel-art.js.
(function(K){
  function instrumentCode(f,g,color){
    const ids=K.panelMetrics(f),has=k=>ids.includes(k),methods=[],read=[],paint=[],values={};
    const method=(...lines)=>methods.push('',...lines.map(t=>'    '+t));
    const use=(...lines)=>read.push(...lines.map(t=>'        '+t));
    const draw=(...lines)=>paint.push(...lines.map(t=>'        '+t));
    const setColor=hex=>'dc.setColor('+color(hex)+', Graphics.COLOR_TRANSPARENT);';
    if(g.arcs.length){
      method('private function renderDial(dc, x, y, r, start, amount, value, pen, shade) {',
        '    if (value == null || value <= 0) { return; }',
        '    var n = value > 100 ? 100 : value;',
        '    var extent = (amount * n / 100).toNumber();',
        '    if (extent == 0) { return; }',
        '    dc.setColor(shade, Graphics.COLOR_TRANSPARENT);',
        '    dc.setPenWidth(pen);',
        '    dc.drawArc(x, y, r, amount > 0 ? Graphics.ARC_CLOCKWISE : Graphics.ARC_COUNTER_CLOCKWISE, start, (start - extent + 360) % 360);',
        '    dc.setPenWidth(1);','}');
      for(const q of g.arcs){
        draw('renderDial(dc, '+[q.x,q.y,q.r,(360-q.from)%360,q.span,q.id==='goal'?'progress':'battery',q.pen,color(q.col)].join(', ')+');');
      }
    }
    if(g.hands){
      const {x,y,r}=g.hands;
      method('private function hand(dc, turns, length, weight, shade) {',
        '    var angle = turns * 6.2831853;',
        '    var xx = (Toybox.Math.sin(angle) * length).toNumber();',
        '    var yy = (Toybox.Math.cos(angle) * length).toNumber();',
        '    dc.setColor(shade, Graphics.COLOR_TRANSPARENT);',
        '    dc.setPenWidth(weight);',
        '    dc.drawLine('+x+', '+y+', '+x+' + xx, '+y+' - yy);',
        '    dc.setPenWidth(1);','}');
      draw('hand(dc, ((now.hour % 12) * 60 + now.min) / 720.0, '+Math.round(r*.55)+', '+Math.max(2,g.px(.011))+', '+color(f.text)+');',
        'hand(dc, now.min / 60.0, '+Math.round(r*.78)+', '+Math.max(2,g.px(.008))+', '+color(f.accent)+');',
        'dc.fillCircle('+x+', '+y+', '+g.px(.011)+');');
    }
    if(g.zone){
      const z=g.zone;
      draw('var utcMinutes = ((Time.now().value() % 86400) / 60).toNumber();',
        'var otherMinutes = (utcMinutes + '+(f.zone+1440)+') % 1440;',
        'var zulu = (otherMinutes / 60).toNumber().format("%02d") + ":" + (otherMinutes % 60).format("%02d");',
        setColor(f.secondary),
        'dc.drawText('+z.x+', '+(z.y-Math.floor(g.data.h/2))+', _data, zulu, Graphics.TEXT_JUSTIFY_CENTER);');
    }
    // All readings are nullable. No direct recording or sensor activation in the watch face.
    if(has('notices')||has('alarm')){
      use('var device = System.getDeviceSettings();');
      for(const [k,prop] of [['notices','notificationCount'],['alarm','alarmCount']])if(has(k)){
        values[k]='((device has :'+prop+') ? numberText(device.'+prop+') : "--")';
      }
    }
    for(const [id,key] of [['climb','metersClimbed'],['target','stepGoal'],['floorGoal','floorsClimbedGoal'],['downFloors','floorsDescended'],['descent','metersDescended'],['weekGoal','activeMinutesWeekGoal'],['recovery','timeToRecovery'],['resp','respirationRate'],['stress','stressScore']])if(has(id)){
      values[id]='((info has :'+key+') ? numberText(info.'+key+') : "--")';
    }
    if(has('remain')){
      use('var stepsLeft = "--";','if (info.stepGoal != null && info.stepGoal > 0 && info.steps != null) {',
         '    stepsLeft = info.steps >= info.stepGoal ? "0" : numberText(info.stepGoal - info.steps);','}');
      values.remain='stepsLeft';
    }
    for(const [id,prop,field] of [['moderate','activeMinutesDay','moderate'],['vigorous','activeMinutesDay','vigorous'],['week','activeMinutesWeek','total']])if(has(id)){
      const a='info.'+prop;
      values[id]='((info has :'+prop+' && '+a+' != null && '+a+' has :'+field+') ? numberText('+a+'.'+field+') : "--")';
    }
    if(has('weekPct')){
      use('var weekPct = "--";','if (info has :activeMinutesWeek && info has :activeMinutesWeekGoal && info.activeMinutesWeek != null && info.activeMinutesWeek.total != null && info.activeMinutesWeekGoal != null && info.activeMinutesWeekGoal > 0) {',
        '    weekPct = numberText(100.0 * info.activeMinutesWeek.total / info.activeMinutesWeekGoal) + "%";','}');
      values.weekPct='weekPct';
    }
    if(has('utc')){
      use('var gmt = Gregorian.utcInfo(Time.now(), Time.FORMAT_SHORT);');
      values.utc='gmt.hour.format("%02d") + ":" + gmt.min.format("%02d")';
    }
    if(has('days')||has('solar')){
      use('var stats = System.getSystemStats();');
      if(has('days')){
        use('var life = "--";','if ((stats has :batteryInDays) && stats.batteryInDays != null && stats.batteryInDays >= 0) {',
          '    life = stats.batteryInDays < 100 ? stats.batteryInDays.format("%.1f") : numberText(stats.batteryInDays);','}');
        values.days='life';
      }
      if(has('solar')){
        use('var sun = "--";','if ((stats has :solarIntensity) && stats.solarIntensity != null && stats.solarIntensity >= 0) { sun = numberText(stats.solarIntensity) + "%"; }');
        values.solar='sun';
      }
    }
    if(K.weatherIds.some(has)){
      use('var weather = null;',
        'if ((Toybox has :Weather) && (Toybox.Weather has :getCurrentConditions)) {',
        '    weather = Toybox.Weather.getCurrentConditions();','}');
      for(const [id,key,fmt] of [
        ['temp','temperature','t'],['pressure','pressure','pressure'],['humidity','relativeHumidity','pct'],
        ['feels','feelsLikeTemperature','t'],['clouds','cloudCover','pct'],['dew','dewPoint','t'],['uv','uvIndex','speed'],['bearing','windBearing','whole'],['visibility','visibility','km'],
        ['wind','windSpeed','speed'],['rain','precipitationChance','pct'],['high','highTemperature','t'],['low','lowTemperature','t']]){
        if(!has(id))continue;
        const ref='weather.'+key,name='wx_'+id;
        const value={t:'Toybox.Math.round('+ref+').toNumber().toString()',pressure:'Toybox.Math.round('+ref+' / 100.0).toNumber().toString()',pct:'numberText('+ref+') + "%"',whole:'numberText('+ref+')',km:'('+ref+' / 1000.0).format("%.1f")',speed:ref+'.format("%.1f")'}[fmt];
        use('var '+name+' = "--";',
          'if (weather != null && (weather has :'+key+') && '+ref+' != null) { '+name+' = '+value+'; }');
        values[id]=name;
      }
    }
    if(K.positionIds.some(has)){
      method('private function sunText(instant) {','    if (instant == null) { return "--"; }',
        '    var local = Gregorian.info(instant, Time.FORMAT_SHORT);',
        '    return local.hour.format("%02d") + ":" + local.min.format("%02d");','}');
      for(const [id,fn] of [['sunrise','getSunrise'],['sunset','getSunset']])if(has(id)){
        const name='wx_'+id;
        use('var '+name+' = "--";',
          'if (weather != null && (weather has :observationLocationPosition) && weather.observationLocationPosition != null && (Toybox.Weather has :'+fn+')) {',
          '    '+name+' = sunText(Toybox.Weather.'+fn+'(weather.observationLocationPosition, Time.now()));','}');
        values[id]=name;
      }
    }
    for(const [id,fn] of [['alt','getElevationHistory'],['body','getBodyBatteryHistory'],['oxygen','getOxygenSaturationHistory']]){
      if(!has(id)||g.chart?.id===id)continue;
      const variable='last_'+id;
      method('private function '+variable+'() {',
        '    if ((Toybox has :SensorHistory) && (Toybox.SensorHistory has :'+fn+')) {',
        '        var iter = Toybox.SensorHistory.'+fn+'({:period => 1, :order => Toybox.SensorHistory.ORDER_NEWEST_FIRST});',
        '        if (iter != null) {',
        '            var point = iter.next();',
        '            if (point != null && point.data != null'+(id==='body'?' && point.data >= 0 && point.data <= 100':id==='oxygen'?' && point.data > 0 && point.data <= 100':'')+') {',
        '                return Toybox.Math.round(point.data).toNumber().toString()'+(id==='oxygen'?' + "%"':'')+';',
        '            }','        }','    }','    return "--";','}');
      values[id]=variable+'()';
    }
    if(g.chart){
      const {id,x,y,right,bottom}=g.chart,heart=id==='hr';
      const val=heart?'point.heartRate':'point.data',shade=heart?f.secondary:f.accent;
      method('private function trend(dc) {',
        '    var iter = null;',
        ...(heart?[
          '    if (ActivityMonitor has :getHeartRateHistory) {',
          '        iter = ActivityMonitor.getHeartRateHistory(24, true);','    }']:[
          '    if ((Toybox has :SensorHistory) && (Toybox.SensorHistory has :getElevationHistory)) {',
          '        iter = Toybox.SensorHistory.getElevationHistory({:period => 24, :order => Toybox.SensorHistory.ORDER_NEWEST_FIRST});','    }']),
        '    if (iter == null) { return "--"; }',
        '    var samples = new [24];',
        '    var lo = null;', '    var hi = null;', '    var recent = "--";',
        '    var count = 0;',
        '    for (var i = 0; i < 24; i += 1) {',
        '        var point = iter.next();',
        '        if (point == null) { break; }',
        '        count += 1;',
        '        var v = '+val+';',
        '        if (v == null'+(heart?' || v <= 0 || v == ActivityMonitor.INVALID_HR_SAMPLE':'')+') { continue; }',
        '        if (i == 0) { recent = Toybox.Math.round(v).toNumber().toString(); }',
        '        samples[i] = v;',
        '        if (lo == null || v < lo) { lo = v; }',
        '        if (hi == null || v > hi) { hi = v; }',
        '    }',
        '    if (lo == null) { return recent; }',
        '    '+setColor(shade),
        '    dc.setPenWidth('+Math.max(1,g.px(.006))+');',
        '    var prevX = null;', '    var prevY = null;',
        '    for (var j = 0; j < count; j += 1) {',
        '        var n = samples[j];',
        '        if (n == null) { prevX = null; continue; }',
        '        var tx = '+right+' - Toybox.Math.round(j * '+(right-x)+' / 23.0).toNumber();',
        '        var ty = '+Math.round((y+bottom)/2)+';',
        '        if (hi > lo) { ty = '+bottom+' - Toybox.Math.round((n - lo) * '+(bottom-y)+'.0 / (hi - lo)).toNumber(); }',
        '        if (prevX != null) { dc.drawLine(prevX, prevY, tx, ty); }',
        '        if (j == 0) { dc.fillCircle(tx, ty, '+g.px(.009)+'); }',
        '        prevX = tx; prevY = ty;',
        '    }',
        '    dc.setPenWidth(1);',
        '    return recent;','}');
      const variable=heart?'pulse':'lastHeight';
      use('var '+variable+' = trend(dc);');
      values[id]=variable;
    }
    return {methods,read,paint,values};
  }
  Object.assign(K,{instrumentCode});
})(window.K);
