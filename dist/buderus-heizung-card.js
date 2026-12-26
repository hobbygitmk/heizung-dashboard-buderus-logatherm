/*
 * Buderus Heizung Card – Anlagenschema, Historie, Energie und Effizienz für
 * Home Assistant. Datenquelle: Integration "bosch_k40rf" (Buderus MX400).
 * Die Karte liest nur. Sie sendet keine Befehle an die Heizung.
 */
(() => {
  "use strict";
  const VERSION = "1.1.0";

  // ------------------------------------------------------------------ Rollen
  // Rolle -> [Bezeichnung, API-Pfade in Reihenfolge der Bevorzugung].
  // Die Integration bildet unique_id = <Gateway>_<Pfad mit "_" statt "/">.
  // "=Name" sucht Signale ohne dokumentierten Pfad über ihren Namen im Plugin.
  const ROLES = {
    outdoor: ["Außentemperatur", ["system/sensors/temperatures/outdoor_t1", "signals/SRC.OutdoorTemp"]],
    outdoorDamped: ["Gedämpfte Außentemperatur", ["signals/SC.DampOutdTemp"]],
    status: ["Kältekreis Status", ["heatSources/hs1/refrigerant/status"]],
    hpType: ["Wärmepumpentyp", ["heatSources/hs1/heatPumpType"]],
    modulation: ["Modulation", ["heatSources/actualModulation"]],
    demand: ["Wärmebedarf", ["heatSources/actualHeatDemand"]],
    compSpeed: ["Verdichter Drehzahl", ["heatSources/hs1/refrigerant/compressorActualSpeed"]],
    compPower: ["Verdichter Leistung", ["heatSources/hs1/refrigerant/compressorElecPowerActual", "heatSources/compressor/powerElecActual"]],
    compTemp: ["Verdichtertemperatur", ["heatSources/hs1/refrigerant/compressorTemp"]],
    fan: ["Lüfterdrehzahl", ["heatSources/hs1/oduFanSpeed"]],
    hotGas: ["Heißgastemperatur", ["heatSources/hs1/refrigerant/hotGasTemp"]],
    suctionGas: ["Sauggastemperatur", ["heatSources/hs1/refrigerant/suctionGasTemp"]],
    highPressure: ["Hochdrucktemperatur", ["heatSources/hs1/refrigerant/highPressureTemp"]],
    lowPressure: ["Niederdrucktemperatur", ["heatSources/hs1/refrigerant/lowPressureTemp"]],
    liquidHeat: ["Flüssigkeitsleitung Heizung", ["heatSources/hs1/refrigerant/liquidPipeHeatingTemp"]],
    liquidCool: ["Flüssigkeitsleitung Kühlung", ["heatSources/hs1/refrigerant/liquidPipeCoolingTemp"]],
    evap1: ["Verdampfertemperatur TL1", ["heatSources/sensors/evaporatorTemp_tl1"]],
    evap2: ["Verdampfertemperatur TL2", ["heatSources/sensors/evaporatorTemp_tl2"]],
    compOn: ["Verdichter aktiv", ["=Verdichter Aktiv", "=Verdichter Status"]],
    heatPower: ["Wärmeleistung Verdichter", ["=Verdichter Leistung"]],
    fourWay: ["4-Wege-Ventil", ["=Fourway Ventil"]],
    expansion: ["Expansionsventil", ["=Expansion Ventil Aktuell"]],
    panTemp: ["Kondensatwanne Temperatur", ["=Drip Pan Temperatur"]],
    panHeater: ["Kondensatwannenheizung", ["=Drip Pan Heizer"]],
    crankcase: ["Kurbelgehäuseheizung", ["=Crankcase Heizer"]],
    inverterHot: ["Inverter überhitzt", ["=Inverter Overheated"]],
    silent: ["Flüsterbetrieb", ["system/powerConstraints/silentMode/status"]],
    starts: ["Verdichterstarts gesamt", ["heatSources/hs1/numberOfStarts_total", "heatSources/numberOfStarts"]],
    startsCh: ["Verdichterstarts Heizung", ["heatSources/hs1/numberOfStarts_ch"]],
    startsDhw: ["Verdichterstarts Warmwasser", ["heatSources/hs1/numberOfStarts_dhw"]],
    hours: ["Betriebszeit gesamt", ["heatSources/hs1/workingTime_total", "heatSources/workingTime/totalSystem"]],
    hoursCh: ["Betriebszeit Heizung", ["heatSources/hs1/workingTime_ch"]],
    hoursDhw: ["Betriebszeit Warmwasser", ["heatSources/hs1/workingTime_dhw"]],

    hpSupply: ["Vorlauf Wärmepumpe", ["heatSources/hs1/supplyFlowCondenserTemp", "signals/SRC.IntFlowTemp"]],
    hpReturn: ["Rücklauf Wärmepumpe", ["heatSources/hs1/returnFlowTemp", "=Rücklauf Temperatur", "heatSources/returnTemperature"]],
    pump0Speed: ["Primärpumpe Drehzahl", ["heatSources/hs1/refrigerant/heatCarrierPumpSpeed"]],
    pump0Flow: ["Primärpumpe Durchfluss", ["heatSources/hs1/pumpVolumeFlow", "signals/SRC.SystemPumpVolumeFlow"]],
    pump0Diff: ["Systempumpe Differenzdruck", ["signals/SRC.SystemPumpPressureDifference"]],
    heaterOn: ["Zuheizer Status", ["heatSources/Source/eHeater/status", "heatSources/additionalHeater/primary/status"]],
    heaterPower: ["Zuheizer Leistung", ["heatSources/eHeater/powerElecActual", "heatSources/eHeater/powerElecActualLowResolution"]],
    heaterFlow: ["Zuheizer Vorlauftemperatur", ["heatSources/additionalHeater/flowTemp"]],
    heater1: ["Zuheizer Stufe 1", ["=Electrical Heizer Step1"]],
    heater2: ["Zuheizer Stufe 2", ["=Electrical Heizer Step2"]],
    heater3: ["Zuheizer Stufe 3", ["=Electrical Heizer Step3"]],
    heaterBlock: ["Zuheizer extern gesperrt", ["signals/SRC.CUHP.Additional.ExternBlocked"]],
    dhwValve: ["Warmwasserventil", ["=Dhw Ventil"]],
    valveRelay: ["3-Wege-Ventil Relais", ["signals/SRC.RelayStatus.3WayValve"]],
    pressure: ["Anlagendruck", ["heatSources/systemPressure"]],
    autoFill: ["Automatische Befüllung", ["signals/SRC.AutoFillingActive"]],
    supply: ["System-Vorlauf", ["heatSources/actualSupplyTemperature"]],
    supplySet: ["System-Vorlauf Soll", ["heatSources/currentSupplySetpoint"]],
    ret: ["Rücklauf Wärmeerzeuger", ["heatSources/returnTemperature"]],

    hcPump: ["Heizkreispumpe", ["heatingCircuits/{hc}/pumpStatus", "signals/SRC.CUHP.CH.{HC}PumpRelay", "signals/SRC.RelayStatus.CHPump", "signals/SRC.{HC}.FlowCtrl.PumpRequest", "signals/{HC}MOD.FlowCtrl.PumpRequest"]],
    hcSpeed: ["Heizungspumpe Drehzahl", ["=Ch Pumpe Drehzahl"]],
    hcFlow: ["Heizkreispumpe Durchfluss", ["signals/SRC.{HC}.FlowCtrl.PumpVolumeFlow"]],
    hcSupply: ["Heizkreis-Vorlauf", ["signals/{HC}MOD.FlowTemp"]],
    hcSupplySet: ["Heizkreis-Vorlauf Soll", ["signals/SC.{HC}.FlowTempSetp", "signals/SRC.{HC}.FlowCtrl.ReqFlowTemp"]],
    hcMax: ["Max. Vorlauf Heizkreis", ["heatingCircuits/{hc}/maxFlowTemp", "signals/SC.{HC}.MaxFlowTempSetp"]],
    room: ["Raumtemperatur", ["heatingCircuits/{hc}/roomtemperature", "signals/{HC}ROOMREMOTE.IntRoomTemp", "signals/SC.IntRoomTemp"]],
    roomSet: ["Raumtemperatur Soll", ["heatingCircuits/{hc}/currentRoomSetpoint", "signals/SC.{HC}.RTSD.CurrentRoomTempSetp"]],
    humidity: ["Luftfeuchtigkeit", ["heatingCircuits/{hc}/actualHumidity", "signals/{HC}ROOMREMOTE.RelativeHumidity"]],
    hcStatus: ["Status Heizkreis", ["heatingCircuits/{hc}/overallStatus", "signals/SC.{HC}.CurrentOpStatus"]],
    season: ["Sommer-/Winterbetrieb", ["heatingCircuits/{hc}/currentSuWiMode"]],
    hcBlock: ["Heizung extern gesperrt", ["signals/SRC.CUHP.CH.ExternBlocked"]],

    dhwTemp: ["Warmwassertemperatur", ["dhwCircuits/{dhw}/actualTemp", "heatSources/dhw/cylinderTemperature", "signals/SRC.IntDHW.CylTemp"]],
    dhwUpper: ["Speichertemperatur oben", ["heatSources/dhw/cylinderUpperTemp"]],
    dhwTap: ["Auslauftemperatur", ["dhwCircuits/{dhw}/outTemp"]],
    dhwSet: ["Warmwassertemperatur Soll", ["dhwCircuits/{dhw}/currentSetpoint"]],
    dhwLevel: ["Temperaturniveau", ["dhwCircuits/{dhw}/currentTemperatureLevel"]],
    dhwStatus: ["Status Warmwasser", ["dhwCircuits/{dhw}/overallStatus"]],
    dhwRun: ["Warmwasserbereitung", ["signals/SRC.IntDHW.DHURunning"]],
    dhwExtra: ["Extra-Ladung", ["signals/SRC.IntDHW.ExtraActive", "signals/SC.{DHW}.SD.ExtraActive"]],
    dhwRemain: ["Lade-Restzeit", ["dhwCircuits/{dhw}/chargeRemainingTime"]],
    dhwDisinfect: ["Thermische Desinfektion", ["dhwCircuits/{dhw}/tdrunningStatus"]],
    dhwBlock: ["Warmwasser extern gesperrt", ["signals/SRC.CUHP.DHW.ExternBlocked"]],
    circPump: ["Zirkulationspumpe", ["signals/SRC.IntDHW.CircPumpStatus"]],

    notes: ["Systemmeldungen", ["notifications"]],
    fallback: ["Notbetrieb", ["heatSources/fallbackOperation/status"]],
  };
  // Energierollen: <Bereich><Größe>, z. B. totalOut, chComp
  const AREAS = { total: "Gesamt", ch: "Heizung", dhw: "Warmwasser" };
  const PARTS = { Out: ["Wärme", "outputProduced"], El: ["Strom", "electricity"], Comp: ["Strom Verdichter", "compressor"], Aux: ["Strom Zuheizer", "eheater"] };
  for (const [a, an] of Object.entries(AREAS))
    for (const [p, [pn, key]] of Object.entries(PARTS))
      ROLES[a + p] = [`${pn} ${an}`, [`heatSources/emon/${a}Consumption_${key}`, ...(p === "El" ? [] : [`heatSources/hs1/emon/${a}Consumption_${key}`])]];

  const COMPONENTS = {
    odu: ["Außengerät", ["status", "outdoor", "outdoorDamped", "compOn", "compSpeed", "compPower", "heatPower", "fan", "modulation", "demand", "compTemp", "hotGas", "suctionGas", "highPressure", "lowPressure", "liquidHeat", "liquidCool", "evap1", "evap2", "fourWay", "expansion", "panTemp", "panHeater", "crankcase", "inverterHot", "silent", "starts", "startsCh", "startsDhw", "hours", "hoursCh", "hoursDhw", "hpType"]],
    primary: ["Vor- und Rücklauf Wärmepumpe", ["hpSupply", "hpReturn", "pump0Flow"]],
    pump0: ["Primärpumpe", ["pump0Speed", "pump0Flow", "pump0Diff"]],
    heater: ["Elektrischer Zuheizer", ["heaterPower", "heaterOn", "heater1", "heater2", "heater3", "heaterFlow", "heaterBlock", "totalAux", "chAux", "dhwAux"]],
    valve: ["3-Wege-Umschaltventil", ["dhwValve", "dhwRun", "status", "valveRelay"]],
    pressure: ["Anlagendruck", ["pressure", "autoFill"]],
    buffer: ["Pufferspeicher 70 l", ["supply", "supplySet", "ret"]],
    hcpump: ["Heizkreispumpe", ["hcFlow", "hcPump", "hcSpeed", "hcSupply", "hcSupplySet", "hcMax"]],
    house: ["Fußbodenheizung und Raum", ["room", "roomSet", "humidity", "hcSupply", "hcSupplySet", "hcStatus", "season", "hcPump", "hcBlock"]],
    dhw: ["Warmwasserspeicher", ["dhwTemp", "dhwSet", "dhwUpper", "dhwTap", "dhwRun", "dhwStatus", "dhwLevel", "dhwExtra", "dhwRemain", "dhwDisinfect", "dhwBlock"]],
    circ: ["Zirkulationspumpe", ["circPump", "dhwTap", "dhwTemp"]],
  };

  // ------------------------------------------------------------- Hilfsfunktionen
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nf = (v, d = 1) => (v == null || !isFinite(v) ? "–" : v.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const kwh = (v) => (v == null ? "–" : nf(v, Math.abs(v) >= 100 ? 0 : 1));
  const BAD = new Set(["unknown", "unavailable", "", undefined, null]);
  const ok = (st) => !!st && !BAD.has(st.state);
  const dt = (t, o) => new Date(t).toLocaleString("de-DE", o);
  const DAY = 864e5;

  function niceTicks(min, max, n = 4) {
    if (min === max) { min -= 1; max += 1; }
    const raw = (max - min) / n, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    const lo = Math.floor(min / step) * step, out = [];
    for (let i = 0; i < 20; i++) { const v = lo + i * step; out.push(+v.toFixed(8)); if (v >= max - 1e-9) break; }
    return out;
  }
  const tickDigits = (t) => { const s = t[1] - t[0]; let d = 0; while (d < 4 && Math.abs(s * 10 ** d - Math.round(s * 10 ** d)) > 1e-6) d++; return d; };

  // Zeitraum mit Anfang, Ende und Balkenraster; offset 0 = laufender Zeitraum
  function periodRange(kind, offset, now = new Date()) {
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    if (kind === "day") return { start: new Date(y, m, d + offset), end: new Date(y, m, d + offset + 1), bucket: "hour" };
    if (kind === "week") { const mon = d - ((now.getDay() + 6) % 7) + offset * 7; return { start: new Date(y, m, mon), end: new Date(y, m, mon + 7), bucket: "day" }; }
    if (kind === "month") return { start: new Date(y, m + offset, 1), end: new Date(y, m + offset + 1, 1), bucket: "day" };
    if (kind === "year") return { start: new Date(y + offset, 0, 1), end: new Date(y + offset + 1, 0, 1), bucket: "month" };
    return { start: new Date(2000, 0, 1), end: new Date(y + 1, 0, 1), bucket: "year" };
  }
  function buckets(r, firstData) {
    const out = [];
    let t = r.bucket === "year" ? new Date(firstData ? new Date(firstData).getFullYear() : new Date().getFullYear(), 0, 1) : new Date(r.start);
    while (t < r.end) {
      const n = new Date(t);
      if (r.bucket === "hour") n.setTime(n.getTime() + 36e5);
      else if (r.bucket === "day") n.setDate(n.getDate() + 1);
      else if (r.bucket === "month") n.setMonth(n.getMonth() + 1);
      else n.setFullYear(n.getFullYear() + 1);
      out.push({ start: +t, end: +n });
      t = n;
    }
    return out;
  }
  const sumRows = (rows, a, b) => {
    let s = null;
    for (const r of rows || []) if (r.start >= a && r.start < b && r.change != null) s = (s ?? 0) + r.change;
    return s;
  };
  const ratio = (out, el) => (out != null && el != null && el >= 0.1 ? out / el : null);

  // ------------------------------------------------------------------ Styles
  const CSS = `
  :host{display:block;--s-el:#257de0;--s-heat:#f47230;--s-eff:#00b894;--good:#0aac23;--warn:#fbb315;--crit:#dc3c3d;
    --surf:var(--ha-card-background,var(--card-background-color,#fff));--ink:var(--primary-text-color,#191919);--ink2:var(--secondary-text-color,#666);
    --line:var(--divider-color,#e2e2e2);--hot:#d9482b;--cold:#2f78c4;--idle:#9aa3ab;--soft:color-mix(in srgb,var(--ink) 5%,transparent)}
  :host([dark]){--s-el:#338ced;--s-heat:#e76624;--s-eff:#00a888;--hot:#ee6a4c;--cold:#5a9ee6;--idle:#737b82}
  *{box-sizing:border-box}
  .card{background:var(--surf);color:var(--ink);border-radius:var(--ha-card-border-radius,12px);border:1px solid var(--ha-card-border-color,var(--line));padding:16px;font-family:var(--ha-font-family-body,Roboto,system-ui,sans-serif);container-type:inline-size}
  button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
  button:focus-visible,[role=button]:focus-visible{outline:2px solid var(--s-el);outline-offset:2px}
  header{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;margin-bottom:12px}
  h2{font-size:20px;font-weight:500;margin:0} h3{font-size:15px;font-weight:500;margin:20px 0 8px}
  .seg{display:inline-flex;flex-wrap:wrap;gap:2px;background:var(--soft);border-radius:10px;padding:3px}
  .seg button{padding:7px 12px;border-radius:8px;color:var(--ink2);min-height:34px}
  .seg button[aria-pressed=true]{background:var(--surf);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.18)}
  .seg button:disabled{opacity:.4;cursor:default}
  .state{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14px;color:var(--ink2);margin-bottom:8px}
  .state b{color:var(--ink);font-weight:500}
  .msg{padding:10px 12px;border-radius:8px;border-left:4px solid var(--warn);background:var(--soft);font-size:14px;margin:8px 0}
  .msg.crit{border-color:var(--crit)} .msg:empty{display:none}
  .schema svg{width:100%;height:auto;display:block;max-height:78vh}
  .schema svg.wide{display:block}.schema svg.tall{display:none}
  @container (max-width:640px){.schema svg.wide{display:none}.schema svg.tall{display:block;max-height:none}}
  svg text{fill:var(--ink);font-family:inherit}
  .t{font-size:15px}.t2{font-size:13px;fill:var(--ink2)!important}.v{font-size:18px;font-weight:500}.big{font-size:30px;font-weight:500}.mid{font-size:23px;font-weight:500}
  .box{fill:var(--surf);stroke:var(--ink2);stroke-width:1.5}.zone{fill:var(--soft);stroke:var(--line);stroke-width:1.5}
  .c{cursor:pointer;outline:none}.c:hover .box,.c:focus-visible .box{stroke:var(--s-el);stroke-width:3}.c .hit{fill:transparent}
  .halo{stroke:var(--surf);stroke-width:13;fill:none}
  .pipe{fill:none;stroke-width:6;stroke-linejoin:round;stroke-linecap:round;stroke:var(--idle);transition:stroke .6s}
  .pipe.hot.on{stroke:var(--hot)}.pipe.cold.on{stroke:var(--cold)}
  .flow{fill:none;stroke:#fff;stroke-width:2.5;stroke-linecap:round;stroke-dasharray:2 16;opacity:0}
  .flow.on{opacity:.95;animation:flow var(--dur,1.2s) linear infinite}
  @keyframes flow{to{stroke-dashoffset:-36}}
  .spin{transform-box:fill-box;transform-origin:center}.spin.on{animation:spin var(--dur,1.6s) linear infinite}
  @keyframes spin{to{transform:rotate(360deg)}}
  .sym{fill:var(--idle);transition:fill .4s}.on>.sym,.sym.on{fill:var(--good)}.sym.heat.on{fill:var(--s-heat)}
  .vp{fill:var(--idle)}.vp.on{fill:var(--hot)}
  .coil{fill:none;stroke:var(--idle);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}.coil.on{stroke:var(--hot)}
  @media (prefers-reduced-motion:reduce){.flow.on,.spin.on{animation:none}}
  .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0}
  .tile{background:var(--soft);border-radius:10px;padding:12px;text-align:left}
  .tile .l{font-size:13px;color:var(--ink2)}.tile .n{font-size:24px;font-weight:500;margin-top:2px}.tile .n small{font-size:14px;font-weight:400;color:var(--ink2)}
  .tile .s{font-size:12px;color:var(--ink2);margin-top:2px}
  .bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0}
  .nav{display:flex;align-items:center;gap:4px}.nav button{width:36px;height:36px;border-radius:8px;background:var(--soft)}.nav button:disabled{opacity:.35;cursor:default}.nav span{min-width:130px;text-align:center;font-size:14px}
  .legend{display:flex;gap:16px;font-size:13px;color:var(--ink2);margin:4px 0}.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
  .chart{position:relative}.chart svg{display:block;width:100%;height:auto;touch-action:pan-y}.chart text{font-size:12px;fill:var(--ink2)}
  .grid{stroke:var(--line);stroke-width:1}
  .tip{position:absolute;top:0;pointer-events:none;background:var(--surf);border:1px solid var(--line);border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.2);padding:7px 10px;font-size:13px;white-space:nowrap;transform:translateX(-50%);display:none;z-index:2}
  table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:right;padding:6px 8px;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums}th{font-weight:500;color:var(--ink2)}th:first-child,td:first-child{text-align:left}
  .scroll{overflow-x:auto}.link{color:var(--s-el);padding:6px 0;font-size:14px}.hint{font-size:13px;color:var(--ink2);line-height:1.45}
  .list{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:0 20px}
  .row{display:flex;justify-content:space-between;gap:12px;width:100%;text-align:left;padding:9px 6px;border-bottom:1px solid var(--line);font-size:14px}
  .row:hover,.row[aria-pressed=true]{background:var(--soft)}.row span:last-child{font-weight:500;text-align:right}.row.off span:last-child{color:var(--ink2);font-weight:400}
  dialog{border:0;border-radius:14px;padding:0;width:min(760px,94vw);max-height:90vh;background:var(--surf);color:var(--ink);font-family:var(--ha-font-family-body,Roboto,system-ui,sans-serif)}
  dialog::backdrop{background:rgba(0,0,0,.5)}.dlg{padding:18px}.dlg header{margin-bottom:6px;flex-wrap:nowrap}.x{width:40px;height:40px;font-size:22px;border-radius:50%}
  [hidden]{display:none!important}`;

  // ------------------------------------------------------------- Anlagenschema
  const P = (id, kind, loop, d) => `<path class="halo" d="${d}"/><path class="pipe ${kind}" data-loop="${loop}" d="${d}"/><path class="flow" data-loop="${loop}" d="${d}"/>`;
  const C = (id, x, y, label, inner) => `<g class="c" role="button" tabindex="0" data-c="${id}" aria-label="${label}: Verlauf öffnen" transform="translate(${x} ${y})">${inner}</g>`;
  const T = (x, y, cls, key, txt = "–", a = "start") => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${a}"${key ? ` data-t="${key}"` : ""}>${txt}</text>`;
  const pump = (key, dir) => `<circle class="box" r="21"/><g class="spin" data-spin="${key}"><circle r="15" fill="transparent"/><path class="sym" data-on="${key}" d="M0-14 12 8-12 8Z" transform="rotate(${dir})"/></g>`;
  const fan = () => `<circle r="50" class="box"/><g class="spin" data-spin="fan"><circle r="44" fill="transparent"/>${[0, 120, 240].map((a) => `<path class="sym" data-on="fan" transform="rotate(${a})" d="M0 0C-18-10-20-34 0-43 14-34 12-14 0 0Z"/>`).join("")}</g><circle r="6" fill="var(--ink2)"/>`;
  // Druckanzeige 0–3 bar, 240° Skala
  const arc = (r, a, b) => { const p = (g) => [r * Math.sin(g * Math.PI / 180), -r * Math.cos(g * Math.PI / 180)].map((n) => n.toFixed(1)).join(" "); return `M${p(a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${p(b)}`; };
  const pAng = (v) => -120 + Math.max(0, Math.min(3, v)) * 80;
  const gauge = (cfg) => `<circle class="box" r="42"/><path d="${arc(33, -120, 120)}" fill="none" stroke="var(--crit)" stroke-width="5"/><path d="${arc(33, pAng(cfg.pressure_min), pAng(cfg.pressure_max))}" fill="none" stroke="var(--good)" stroke-width="5"/>
    <g data-needle style="transition:transform .8s"><path d="M-3 0 0-29 3 0Z" fill="var(--ink)"/></g><circle r="4" fill="var(--ink)"/>${T(0, 24, "t2", "pressureShort", "–", "middle")}`;
  const tank = (w, h, coil) => `<rect class="box" width="${w}" height="${h}" rx="22"/><rect x="5" y="5" width="${w - 10}" height="${h - 10}" rx="18" fill="url(#G)" opacity=".28"/>${coil}`;
  const defs = (g) => `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--hot)"/><stop offset="1" stop-color="var(--cold)"/></linearGradient></defs>`;
  const valve = (dirs) => `<circle class="hit" r="26"/><circle class="box" r="22"/>${dirs.map(([k, r]) => `<path class="vp" data-on="${k}" transform="rotate(${r})" d="M0 0-9-17 9-17Z"/>`).join("")}<circle r="4" fill="var(--ink)"/>`;
  const heaterSym = `<rect class="box" x="-34" y="-20" width="68" height="40" rx="8"/><path data-coil="heater" class="coil" d="M-24 0h6l5-10 9 20 9-20 9 20 5-10h5"/>`;
  const floor = (w) => { let d = "M0 0"; for (let i = 0; i < 6; i++) d += `H${i % 2 ? 0 : w}v9`; return d; };

  const wide = (cfg) => `<svg class="wide" viewBox="0 0 1200 590" role="group" aria-label="Anlagenschema">${defs("Gw")}
    <rect class="zone" x="345" y="45" width="505" height="500" rx="16"/>${T(362, 72, "t", "", esc(cfg.indoor_name))}
    ${P("s1", "hot", "primary", "M250 280H560")}${P("s2", "hot", "dhw", "M560 280V100H965")}${P("s3", "hot", "buf", "M560 280H660")}
    ${P("r2", "cold", "dhw", "M965 195H620V430")}${P("r3", "cold", "buf", "M660 430H620")}${P("r1", "cold", "primary", "M620 430H250")}
    ${P("h1", "hot", "hc", "M740 280H908V330H925")}${P("h2", "cold", "hc", "M930 430H740")}${P("z", "hot", "circ", "M1070 65H1135V180H1070")}
    <path class="pipe" d="M410 280V205" style="stroke-width:3"/>
    ${C("odu", 25, 215, "Außengerät", `<rect class="box" width="230" height="280" rx="14"/>${T(16, 28, "t", "", "Außengerät")}${T(16, 47, "t2", "", esc(cfg.outdoor_name))}<g transform="translate(72 118)">${fan()}</g>${T(138, 94, "t2", "", "Außen")}${T(138, 116, "v", "outdoor")}${T(138, 143, "t2", "", "Verdichter")}${T(138, 165, "v", "comp")}${T(16, 204, "t2", "", "Betrieb")}${T(16, 226, "v", "mode")}${T(16, 262, "t2", "elec")}`)}
    ${C("primary", 262, 250, "Vorlauf Wärmepumpe", `<rect class="hit" width="78" height="26" y="-16"/>${T(2, 8, "v", "hpSupply")}`)}
    ${C("primary", 262, 462, "Rücklauf Wärmepumpe", `<rect class="hit" width="78" height="26" y="-20"/>${T(2, 0, "v", "hpReturn")}`)}
    ${C("pressure", 410, 160, "Anlagendruck", `${gauge(cfg)}${T(52, -2, "v", "pressure")}${T(52, 18, "t2", "pressureState", "Anlagendruck")}`)}
    ${C("heater", 410, 280, "Zuheizer", `${heaterSym}${T(0, 40, "t2", "", "Zuheizer", "middle")}${T(0, 58, "t", "heater", "–", "middle")}`)}
    ${C("valve", 560, 280, "Umschaltventil", `${valve([["vDhw", 0], ["vHc", 90], ["vIn", 270]])}${T(-28, -30, "t2", "", "Ventil", "end")}${T(0, 44, "t", "valve", "–", "middle")}`)}
    ${C("pump0", 490, 430, "Primärpumpe", `${pump("pump0", -90)}${T(0, 42, "t2", "", "Primärpumpe", "middle")}${T(0, 61, "t", "pump0", "–", "middle")}`)}
    ${C("buffer", 655, 250, "Pufferspeicher", `${tank(90, 210, "").replace("#G", "#Gw")}${T(45, 100, "t", "", "Puffer", "middle")}${T(45, 120, "t2", "", "70 l", "middle")}`)}
    ${C("hcpump", 800, 280, "Heizkreispumpe", `${pump("hcPump", 90)}${T(0, 42, "t2", "", "Heizkreis-", "middle")}${T(0, 58, "t2", "", "pumpe", "middle")}${T(0, 78, "t", "hcPump", "–", "middle")}`)}
    ${C("buffer", 860, 262, "System-Vorlauf", `<rect class="hit" width="66" height="26" y="-20"/>${T(0, 0, "v", "supply")}`)}
    ${C("buffer", 860, 462, "Rücklauf", `<rect class="hit" width="66" height="26" y="-20"/>${T(0, 0, "v", "ret")}`)}
    ${C("dhw", 960, 35, "Warmwasserspeicher", `${tank(115, 200, `<path class="coil" data-coil="dhw" d="M5 65H88q14 0 14 10t-14 10H36q-14 0-14 10t14 10"/><path class="coil" data-coil="dhw" d="M5 160H88q14 0 14-9"/>`).replace("#G", "#Gw")}${T(57, 38, "t2", "", "Warmwasser", "middle")}${T(57, 130, "mid", "dhw", "–", "middle")}${T(57, 187, "t2", "dhwSet", "Soll –", "middle")}`)}
    ${C("circ", 1135, 122, "Zirkulationspumpe", `${pump("circ", 180)}${T(0, 82, "t2", "", "Zirkulation", "middle")}${T(0, 101, "t", "circ", "–", "middle")}`)}
    ${C("house", 925, 255, "Fußbodenheizung und Raum", `<path class="box" d="M0 60 125 0 250 60V290H0Z" stroke-linejoin="round"/>${T(125, 62, "t2", "roomCap", "Raumtemperatur", "middle")}${T(125, 98, "big", "room", "–", "middle")}${T(125, 124, "t", "roomSet", "Soll –", "middle")}${T(125, 146, "t2", "humidity", "", "middle")}<path class="coil" data-coil="hc" transform="translate(25 190)" d="${floor(200)}"/>${T(125, 276, "t2", "", "Fußbodenheizung", "middle")}`)}
  </svg>`;

  const tall = (cfg) => `<svg class="tall" viewBox="0 0 400 990" role="group" aria-label="Anlagenschema">${defs("Gt")}
    <rect class="zone" x="8" y="262" width="384" height="465" rx="14"/>${T(118, 718, "t2", "", esc(cfg.indoor_name))}
    ${P("s1", "hot", "primary", "M50 215V450")}${P("s2", "hot", "dhw", "M50 450H300V212")}${P("s3", "hot", "buf", "M50 450V570")}
    ${P("r2", "cold", "dhw", "M350 212V510H165")}${P("r3", "cold", "buf", "M165 570V510")}${P("r1", "cold", "primary", "M165 510V215")}
    ${P("h1", "hot", "hc", "M190 620H330V775")}${P("h2", "cold", "hc", "M100 775V670")}${P("z", "hot", "circ", "M255 60H222V170H255")}
    ${C("odu", 8, 10, "Außengerät", `<rect class="box" width="182" height="212" rx="12"/>${T(12, 24, "t", "", "Außengerät")}<g transform="translate(52 84) scale(.82)">${fan()}</g>${T(102, 58, "t2", "", "Außen")}${T(102, 79, "v", "outdoor")}${T(102, 103, "t2", "", "Verdichter")}${T(102, 124, "v", "comp")}${T(12, 158, "t2", "", "Betrieb")}${T(12, 179, "v", "mode")}${T(12, 201, "t2", "elec")}`)}
    ${C("primary", 60, 247, "Vorlauf Wärmepumpe", `<rect class="hit" width="70" height="26" y="-18"/>${T(2, 0, "v", "hpSupply")}`)}
    ${C("primary", 176, 247, "Rücklauf Wärmepumpe", `<rect class="hit" width="70" height="26" y="-18"/>${T(2, 0, "v", "hpReturn")}`)}
    ${C("heater", 50, 340, "Zuheizer", `${heaterSym}${T(0, 40, "t2", "", "Zuheizer", "middle")}${T(0, 58, "t", "heater", "–", "middle")}`.replace(/text x="0"/g, 'text x="40"').replace(/text-anchor="middle"/g, 'text-anchor="start"').replace('y="40"', 'y="-2"').replace('y="58"', 'y="17"'))}
    ${C("pressure", 240, 315, "Anlagendruck", `<g transform="scale(.92)">${gauge(cfg)}</g>${T(0, 58, "t2", "pressureState", "Anlagendruck", "middle")}`)}
    ${C("pump0", 165, 410, "Primärpumpe", `${pump("pump0", 0)}${T(28, -2, "t2", "", "Primärpumpe")}${T(28, 17, "t", "pump0")}`)}
    ${C("valve", 50, 450, "Umschaltventil", `${valve([["vDhw", 90], ["vHc", 180], ["vIn", 0]])}${T(24, 36, "t2", "valveShort")}`)}
    ${C("buffer", 28, 565, "Pufferspeicher", `${tank(167, 110, "").replace("#G", "#Gt")}${T(83, 52, "t", "", "Puffer", "middle")}${T(83, 71, "t2", "", "70 l", "middle")}`)}
    ${C("hcpump", 255, 620, "Heizkreispumpe", `${pump("hcPump", 90)}${T(0, 40, "t2", "", "Heizkreispumpe", "middle")}${T(0, 59, "t", "hcPump", "–", "middle")}`)}
    ${C("buffer", 318, 755, "System-Vorlauf", `<rect class="hit" x="-66" width="66" height="26" y="-18"/>${T(0, 0, "v", "supply", "–", "end")}`)}
    ${C("buffer", 110, 755, "Rücklauf", `<rect class="hit" width="70" height="26" y="-18"/>${T(0, 0, "v", "ret")}`)}
    ${C("dhw", 252, 10, "Warmwasserspeicher", `${tank(138, 212, `<path class="coil" data-coil="dhw" d="M48 206V178q0-12 12-12h26q12 0 12 12v28"/>`).replace("#G", "#Gt")}${T(69, 36, "t2", "", "Warmwasser", "middle")}${T(72, 92, "big", "dhw", "–", "middle")}${T(69, 118, "t2", "dhwSet", "Soll –", "middle")}`)}
    ${C("circ", 222, 112, "Zirkulationspumpe", `${pump("circ", 0)}${T(0, 78, "t2", "circShort", "–", "middle")}`)}
    ${C("house", 15, 770, "Fußbodenheizung und Raum", `<rect class="box" width="370" height="205" rx="14"/>${T(20, 34, "t2", "roomCap", "Raumtemperatur")}${T(20, 72, "big", "room")}${T(200, 56, "t", "roomSet", "Soll –")}${T(205, 77, "t2", "humidity", "")}<path class="coil" data-coil="hc" transform="translate(25 108)" d="${floor(320)}"/>${T(185, 192, "t2", "", "Fußbodenheizung", "middle")}`)}
  </svg>`;

  // -------------------------------------------------------------------- Karte
  class BuderusHeizungCard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this._view = "schema"; this._period = "day"; this._offset = 0; this._area = "total"; this._token = 0; this._map = null;
    }
    static getStubConfig() { return {}; }
    getCardSize() { return 12; }
    getGridOptions() { return { columns: "full", min_columns: 6 }; }

    setConfig(c) {
      this._cfg = { title: "Heizung", indoor_name: "WLW186i-12 TP70", outdoor_name: "WLW-5 MB AR", hc: "hc1", dhw: "dhw1", pressure_min: 1.0, pressure_max: 2.5, entities: {}, ...c };
      this._cfg.pressure_min = +this._cfg.pressure_min; this._cfg.pressure_max = +this._cfg.pressure_max;
      const bad = Object.keys(this._cfg.entities || {}).filter((k) => !ROLES[k]);
      if (bad.length) throw new Error(`Unbekannte Rolle unter "entities": ${bad.join(", ")}`);
      this._map = null; this._build();
      if (this._hass) this.hass = this._hass;
    }
    set hass(h) {
      const conn = this._hass?.connection !== h.connection;
      this._hass = h;
      if (!this._cfg) return;
      this.toggleAttribute("dark", !!h.themes?.darkMode);
      if ((!this._map || conn) && !this._loading) this._discover();
      if (this._map) this._update();
    }
    connectedCallback() { this._timer = setInterval(() => { if (this._view === "energy" && this._offset === 0) this._loadEnergy(); }, 3e5); }
    disconnectedCallback() { clearInterval(this._timer); }

    $(s) { return this.shadowRoot.querySelector(s); }
    $$(s) { return [...this.shadowRoot.querySelectorAll(s)]; }

    // Ordnet jeder Rolle anhand der unique_id die passende Entität zu
    async _discover() {
      this._loading = true;
      let reg = [];
      this._regError = "";
      try { reg = await this._hass.callWS({ type: "config/entity_registry/list" }); }
      catch (e) { this._regError = e?.message || String(e); }
      reg = reg.filter((e) => e.platform === "bosch_k40rf" && !e.disabled_by);
      this._all = reg.map((e) => e.entity_id);
      const { hc, dhw } = this._cfg, map = {};
      for (const [role, [, paths]] of Object.entries(ROLES)) {
        const ids = [];
        if (this._cfg.entities?.[role]) ids.push(this._cfg.entities[role]);
        else for (const p of paths) {
          if (p[0] === "=") {
            const n = p.slice(1), slug = "_" + n.toLowerCase().replace(/[äöü]/g, (c) => ({ ä: "a", ö: "o", ü: "u" }[c])).replace(/[^a-z0-9]+/g, "_");
            const sig = reg.filter((e) => String(e.unique_id).toLowerCase().includes("_signals_"));
            const hit = sig.find((e) => e.original_name === n) || sig.find((e) => e.entity_id.endsWith(slug));
            if (hit) ids.push(hit.entity_id);
            continue;
          }
          const suf = "_" + p.replaceAll("{hc}", hc).replaceAll("{HC}", hc.toUpperCase()).replaceAll("{dhw}", dhw).replaceAll("{DHW}", dhw.toUpperCase()).replaceAll("/", "_").toLowerCase();
          const hit = reg.find((e) => String(e.unique_id).toLowerCase().endsWith(suf));
          if (hit) ids.push(hit.entity_id);
        }
        map[role] = ids;
      }
      this._map = map; this._loading = false;
      this._update();
      if (this._view !== "schema") this._show(this._view);
    }

    _id(role) { const ids = this._map?.[role] || []; return ids.find((i) => ok(this._hass.states[i])) || ids[0]; }
    _st(role) { const i = this._id(role); return i ? this._hass.states[i] : undefined; }
    _num(role) { const s = this._st(role); if (!ok(s)) return null; const v = parseFloat(s.state); return isFinite(v) ? v : null; }
    _on(role) { const s = this._st(role); return ok(s) ? s.state === "on" : null; }
    _watt(role) { const v = this._num(role); return v == null ? null : this._st(role).attributes.unit_of_measurement === "kW" ? v * 1000 : v; }
    _lph(role) {
      const v = this._num(role); if (v == null) return null;
      const u = this._st(role).attributes.unit_of_measurement || "";
      return /min/i.test(u) ? v * 60 : /m³|m3/.test(u) ? v * 1000 : v;
    }
    _fmt(st) {
      if (!st) return "–";
      if (!ok(st)) return "nicht verfügbar";
      if (st.entity_id.startsWith("binary_sensor.")) return st.state === "on" ? "An" : "Aus";
      const v = Number(st.state), u = st.attributes.unit_of_measurement;
      if (st.state.trim() !== "" && isFinite(v)) return nf(v, Number.isInteger(v) && !/°C|bar/.test(u || "") ? 0 : u === "bar" ? 2 : 1) + (u ? ` ${u}` : "");
      return MODES[st.state.toLowerCase()] || st.state;
    }

    // Leitet den Betriebszustand aus den vorhandenen Werten ab
    _model() {
      const raw = String(ok(this._st("status")) ? this._st("status").state : "").toLowerCase();
      const cw = this._watt("compPower"), cs = this._num("compSpeed");
      const comp = cs != null ? cs > 0 : this._on("compOn") ?? (cw == null ? null : cw > 50);
      const defrost = /defrost|abtau/.test(raw);
      const dhwRun = this._on("dhwRun"), vp = this._on("dhwValve");
      const dhw = vp ?? (/^(dhw|warmwasser)/.test(raw) || dhwRun === true), dhwKnown = vp != null || dhwRun != null || !!raw;
      const speed = this._num("pump0Speed"), own = this._lph("pump0Flow");
      const pump0 = speed == null && own == null ? comp : (speed ?? 0) > 0 || (own ?? 0) > 0;
      // Manche Anlagen melden den Primärdurchfluss dauerhaft als 0. Im Heizbetrieb dient dann der Heizkreis als Ersatz.
      const flow = own > 0 ? own : !dhw && !defrost && this._lph("hcFlow") > 0 ? this._lph("hcFlow") : null;
      const hw = this._watt("heaterPower"), heater = hw != null ? hw > 0 : this._on("heaterOn");
      const active = comp || heater;
      let mode = MODES[raw];
      if (dhw && active && !defrost && raw !== "alarm") mode = "Warmwasser";
      if (!mode) mode = raw ? this._fmt(this._st("status")) : comp == null ? "–" : comp ? "Heizen" : "Bereit";
      const sup = this._num(own > 0 ? "hpSupply" : "supply"), ret = this._num(own > 0 ? "hpReturn" : "ret");
      let therm = null, cop = null, src = "";
      const rep = this._watt("heatPower");
      if (rep > 0 && comp && !defrost) {
        therm = rep; src = "von der Wärmepumpe gemeldet";
        if (cw > 100) cop = therm / cw;
      } else if (comp === false) therm = 0;
      else if (flow != null && sup != null && ret != null && !defrost) {
        therm = flow * (sup - ret) * 1.163; src = "aus Durchfluss, Vor- und Rücklauf";
        if (comp && cw > 100 && therm > 0) cop = therm / cw;
        if (therm < 0 || !comp) therm = comp ? null : 0;
      }
      return { src, dhwKnown, raw, comp, cw, cs, defrost, dhw, pump0, speed, flow, heater, hw, mode, therm, cop, hc: this._on("hcPump"), circ: this._on("circPump") };
    }

    _build() {
      const c = this._cfg;
      this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="card">
        <header><h2>${esc(c.title)}</h2><div class="seg" data-nav>${[["schema", "Anlage"], ["energy", "Energie"], ["all", "Alle Werte"]].map(([k, l]) => `<button data-view="${k}" aria-pressed="${k === this._view}">${l}</button>`).join("")}</div></header>
        <div class="msg" data-msg></div>
        <section data-sec="schema"><div class="state" data-state></div><div class="schema">${wide(c)}${tall(c)}</div><p class="hint">Komponente antippen, um Werte und Verlauf zu öffnen. Graue Leitungen führen gerade keinen Durchfluss.</p></section>
        <section data-sec="energy" hidden></section><section data-sec="all" hidden></section></div>
        <dialog aria-label="Verlauf"></dialog>`;
      this.$("[data-nav]").addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) this._show(b.dataset.view); });
      const open = (e) => { const g = e.target.closest("[data-c]"); if (g) { e.preventDefault(); const [t, r] = COMPONENTS[g.dataset.c]; this._openDialog(t, r); } };
      this.$(".schema").addEventListener("click", open);
      this.$(".schema").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") open(e); });
      this.$("dialog").addEventListener("click", (e) => { if (e.target === e.currentTarget || e.target.closest(".x")) this.$("dialog").close(); });
      this.$("dialog").addEventListener("close", (e) => { if (!e.currentTarget.open) this._dlg = null; });
      this.$('[data-sec="all"]').addEventListener("click", (e) => { const b = e.target.closest("[data-e]"); if (b) this._openDialog(this._name(b.dataset.e), [], b.dataset.e); });
      this._show(this._view);
    }
    _show(v) {
      this._view = v;
      this.$$("[data-view]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === v));
      this.$$("[data-sec]").forEach((s) => { s.hidden = s.dataset.sec !== v; });
      if (!this._map) return;
      if (v === "energy") { this._renderEnergy(); this._loadEnergy(); }
      if (v === "all") this._renderAll();
    }

    _update() {
      const m = this._m = this._model(), deg = (r) => { const v = this._num(r); return v == null ? "–" : `${nf(v)} °C`; };
      const onoff = (v) => (v == null ? "–" : v ? "An" : "Aus");
      const pr = this._num("pressure"), pOk = pr == null ? null : pr < this._cfg.pressure_min ? "zu niedrig" : pr > this._cfg.pressure_max ? "zu hoch" : "Druck normal";
      const hum = this._num("humidity"), set = (r) => { const v = this._num(r); return v == null ? "Soll –" : `Soll ${nf(v)} °C`; };
      const dhwOn = m.dhw, vKnown = m.dhwKnown, noRoom = this._num("room") == null, hf = this._lph("hcFlow"), fs = this._num("hcSupplySet");
      const text = {
        outdoor: deg("outdoor"), comp: m.cs != null ? `${nf(m.cs, 0)} %` : onoff(m.comp), mode: m.mode,
        elec: m.cw != null ? `${nf(m.cw, 0)} W elektrisch` : "", hpSupply: deg("hpSupply"), hpReturn: deg("hpReturn"),
        pressure: pr == null ? "–" : `${nf(pr, 2)} bar`, pressureShort: pr == null ? "–" : `${nf(pr, 1)} bar`, pressureState: pOk || "Anlagendruck",
        heater: m.heater == null ? "–" : m.heater ? (m.hw ? `${nf(m.hw / 1000)} kW` : "An") : "Aus",
        valveShort: !vKnown ? "–" : dhwOn ? "Warmwasser" : "Heizung", valve: !vKnown ? "–" : dhwOn ? "→ Warmwasser" : "→ Heizung",
        pump0: m.speed != null ? `${nf(m.speed, 0)} %` : m.flow != null ? `${nf(m.flow, 0)} l/h` : onoff(m.pump0),
        supply: deg("supply"), ret: deg("ret"), hcPump: m.hc && hf > 0 ? `${nf(hf, 0)} l/h` : onoff(m.hc), dhw: deg("dhwTemp"), dhwSet: set("dhwSet"),
        circ: onoff(m.circ), circShort: `Zirk. ${onoff(m.circ)}`, room: deg(noRoom ? "roomSet" : "room"), roomCap: noRoom ? "Raum-Sollwert" : "Raumtemperatur", roomSet: !noRoom ? set("roomSet") : fs == null ? "" : `Vorlauf Soll ${nf(fs)} °C`, humidity: hum == null ? "" : `${nf(hum, 0)} % Luftfeuchte`,
      };
      this.$$("[data-t]").forEach((e) => { const t = text[e.dataset.t] ?? "–"; if (e.textContent !== t) e.textContent = t; });
      const run = { primary: m.pump0, dhw: m.pump0 && dhwOn, buf: m.pump0 && !dhwOn, hc: m.hc, circ: m.circ };
      const fast = m.flow ? Math.max(0.5, Math.min(2.5, 1200 / m.flow)) : 1.2;
      this.$$("[data-loop]").forEach((e) => { e.classList.toggle("on", !!run[e.dataset.loop]); e.style.setProperty("--dur", `${/hc|circ/.test(e.dataset.loop) ? 1.4 : fast.toFixed(1)}s`); });
      const fanV = this._num("fan"), on = { fan: fanV != null ? fanV > 0 : m.comp && !m.defrost, pump0: m.pump0, hcPump: m.hc, circ: m.circ, vDhw: vKnown && dhwOn, vHc: vKnown && !dhwOn, vIn: vKnown };
      this.$$("[data-on]").forEach((e) => e.classList.toggle("on", !!on[e.dataset.on]));
      this.$$("[data-spin]").forEach((e) => { e.classList.toggle("on", !!on[e.dataset.spin]); if (e.dataset.spin === "fan" && fanV) e.style.setProperty("--dur", `${(0.6 + (100 - Math.min(100, fanV)) / 50).toFixed(1)}s`); });
      const coil = { heater: m.heater, dhw: run.dhw, hc: m.hc };
      this.$$("[data-coil]").forEach((e) => e.classList.toggle("on", !!coil[e.dataset.coil]));
      this.$$("[data-needle]").forEach((e) => { e.style.transform = `rotate(${pr == null ? -120 : pAng(pr)}deg)`; });

      const parts = [`Betrieb <b>${esc(m.mode)}</b>`];
      if (m.therm) parts.push(`Wärmeleistung <b>${nf(m.therm / 1000)} kW</b>`);
      if (m.cw != null) parts.push(`Verdichter <b>${nf(m.cw / 1000, 2)} kW</b>`);
      if (m.cop) parts.push(`Effizienz jetzt <b>${nf(m.cop)}</b>`);
      if (this._st("hcStatus")) parts.push(`Heizkreis <b>${esc(this._fmt(this._st("hcStatus")))}</b>`);
      this.$("[data-state]").innerHTML = parts.map((p) => `<span>${p}</span>`).join("");

      const msg = [];
      let crit = false;
      if (this._regError) msg.push(`Die Entitätenliste konnte nicht gelesen werden (${esc(this._regError)}). Trage die Entitäten unter „entities“ in der Kartenkonfiguration ein.`);
      else if (!this._all.length && !Object.keys(this._cfg.entities || {}).length) msg.push("Keine Entitäten der Integration „Bosch K 40 RF“ gefunden. Prüfe unter Einstellungen → Geräte & Dienste, ob sie eingerichtet ist.");
      else if (this._all.length && this._all.every((i) => !ok(this._hass.states[i]))) msg.push("Der MX400 liefert gerade keine Werte. Prüfe die Netzwerkverbindung des Gateways.");
      if (pr != null && pOk !== "Druck normal") { crit = true; msg.push(`Anlagendruck ${pOk}: ${nf(pr, 2)} bar. Eingestellter Bereich: ${nf(this._cfg.pressure_min)} bis ${nf(this._cfg.pressure_max)} bar.`); }
      if (m.raw === "alarm") { crit = true; msg.push("Die Wärmepumpe meldet eine Störung. Details stehen am Bedienteil oder in der MyBuderus-App."); }
      if (this._on("fallback")) { crit = true; msg.push("Die Anlage läuft im Notbetrieb."); }
      const n = this._st("notes");
      if (ok(n) && !/^(0|keine.*|none|no errors|ok|\[\])$/i.test(n.state.trim())) msg.push(`Systemmeldung: ${esc(n.state)}`);
      const box = this.$("[data-msg]"); box.innerHTML = msg.join("<br>"); box.classList.toggle("crit", crit);

      if (this._view === "energy") this._liveTiles();
      if (this._view === "all") this.$$('[data-sec="all"] [data-e]').forEach((b) => { b.lastElementChild.textContent = this._fmt(this._hass.states[b.dataset.e]); });
      if (this._dlg) this.$$("dialog [data-e]").forEach((b) => { b.lastElementChild.textContent = this._fmt(this._hass.states[b.dataset.e]); });
    }

    // ------------------------------------------------------- Energie & Effizienz
    _renderEnergy() {
      const seg = (attr, cur, list) => `<div class="seg">${list.map(([k, l]) => `<button data-${attr}="${k}" aria-pressed="${k === cur}">${l}</button>`).join("")}</div>`;
      const s = this.$('[data-sec="energy"]');
      s.innerHTML = `<h3>Aktuell</h3><div class="tiles" data-live></div><h3>Auswertung</h3>
        <div class="bar">${seg("p", this._period, [["day", "Tag"], ["week", "Woche"], ["month", "Monat"], ["year", "Jahr"], ["all", "Historisch"]])}${seg("a", this._area, Object.entries(AREAS))}
        <div class="nav" ${this._period === "all" ? "hidden" : ""}><button data-step="-1" aria-label="Zurück">‹</button><span data-label></span><button data-step="1" aria-label="Weiter" ${this._offset >= 0 ? "disabled" : ""}>›</button></div></div><div data-out><p class="hint">Lade Werte …</p></div>`;
      s.onclick = (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.p) { this._period = b.dataset.p; this._offset = 0; }
        else if (b.dataset.a) this._area = b.dataset.a;
        else if (b.dataset.step) this._offset = Math.min(0, this._offset + +b.dataset.step);
        else if (b.dataset.table) { this._table = !this._table; return this._drawEnergy(); }
        else return;
        this._renderEnergy(); this._loadEnergy();
      };
      const r = periodRange(this._period, this._offset), f = { day: "2-digit", month: "2-digit", year: "numeric" };
      this.$("[data-label]").textContent = this._period === "day" ? dt(r.start, { weekday: "short", ...f }) : this._period === "week" ? `${dt(r.start, { day: "2-digit", month: "2-digit" })} – ${dt(+r.end - 36e5 * 12, f)}` : this._period === "month" ? dt(r.start, { month: "long", year: "numeric" }) : String(r.start.getFullYear());
      this._liveTiles();
    }
    _tile(l, n, u, s = "") { return `<div class="tile"><div class="l">${l}</div><div class="n">${n}${u && n !== "–" ? ` <small>${u}</small>` : ""}</div><div class="s">${s}</div></div>`; }
    _liveTiles() {
      const el = this.$("[data-live]"); if (!el) return;
      const m = this._m, eff = m.cop ? [nf(m.cop), "Wärmeleistung geteilt durch Verdichterstrom"] : this._recent ? [nf(this._recent), "Mittel der letzten 3 Stunden"] : ["–", m.defrost ? "Gerät taut ab" : m.comp ? "Messwerte fehlen" : "Verdichter steht"];
      const tot = (a) => { const el = this._num(a + "El") ?? (this._num(a + "Comp") == null ? null : this._num(a + "Comp") + (this._num(a + "Aux") ?? 0)); return ratio(this._num(a + "Out"), el); };
      el.innerHTML = this._tile("Effizienz jetzt", eff[0], "", eff[1]) + this._tile("Wärmeleistung", m.therm == null ? "–" : nf(m.therm / 1000), "kW", esc(m.src)) +
        this._tile("Verdichter", m.cw == null ? "–" : nf(m.cw / 1000, 2), "kW", "elektrisch") + this._tile("Zuheizer", m.hw == null ? (m.heater == null ? "–" : m.heater ? "An" : "Aus") : nf(m.hw / 1000), m.hw == null ? "" : "kW", "elektrisch") +
        this._tile("Effizienz seit Inbetriebnahme", nf(tot("total")), "", `Heizung ${nf(tot("ch"))} · Warmwasser ${nf(tot("dhw"))}`);
    }
    async _stats(ids, start, end, period, types) {
      ids = [...new Set(ids.filter(Boolean))];
      if (!ids.length) return {};
      return this._hass.callWS({ type: "recorder/statistics_during_period", start_time: start.toISOString(), end_time: end.toISOString(), statistic_ids: ids, period, types, units: { energy: "kWh" } });
    }
    async _loadEnergy() {
      if (!this._map) return;
      const tok = ++this._token, r = periodRange(this._period, this._offset);
      const roles = Object.keys(AREAS).flatMap((a) => Object.keys(PARTS).map((p) => a + p)), ids = roles.map((x) => this._id(x));
      try {
        const now = new Date(), [data, recent] = await Promise.all([
          this._stats(ids, r.start, r.end, r.bucket === "year" ? "month" : r.bucket, ["change"]),
          this._stats(["totalOut", "totalEl", "totalComp", "totalAux"].map((x) => this._id(x)), new Date(now - 3 * 36e5), now, "5minute", ["change"]),
        ]);
        if (tok !== this._token) return;
        const series = (d, area) => {
          const g = (p) => d[this._id(area + p)], elRows = g("El");
          return { out: (a, b) => sumRows(g("Out"), a, b), el: (a, b) => {
            if (elRows?.length) return sumRows(elRows, a, b);
            const c = sumRows(g("Comp"), a, b), x = sumRows(g("Aux"), a, b);
            return c == null && x == null ? null : (c ?? 0) + (x ?? 0);
          } };
        };
        const rs = series(recent, "total"); this._recent = ratio(rs.out(0, Infinity), rs.el(0, Infinity));
        const first = Math.min(...Object.values(data).flat().map((x) => x.start));
        const s = series(data, this._area), a = +r.start, b = +r.end;
        this._en = { r, rows: buckets(r, isFinite(first) ? first : null).map((k) => ({ ...k, out: s.out(k.start, k.end), el: s.el(k.start, k.end) })), out: s.out(a, b), el: s.el(a, b), first,
          split: ["ch", "dhw"].map((k) => { const q = series(data, k); return [AREAS[k], q.out(a, b), q.el(a, b)]; }) };
        this._drawEnergy(); this._liveTiles();
      } catch (e) {
        if (tok === this._token && this.$("[data-out]")) this.$("[data-out]").innerHTML = `<div class="msg crit">Statistik konnte nicht geladen werden: ${esc(e?.message || e)}</div>`;
      }
    }
    _drawEnergy() {
      const o = this.$("[data-out]"), e = this._en; if (!o || !e) return;
      if (e.out == null && e.el == null) { o.innerHTML = `<p class="hint">Für diesen Zeitraum gibt es keine Energiewerte. Home Assistant zeichnet sie erst auf, seit das Plugin eingerichtet ist.</p>`; return; }
      const lab = (t, long) => e.r.bucket === "hour" ? dt(t, { hour: "2-digit", minute: "2-digit" }) : e.r.bucket === "day" ? dt(t, long ? { weekday: "short", day: "2-digit", month: "2-digit" } : this._period === "week" ? { weekday: "short" } : { day: "numeric" }) : e.r.bucket === "month" ? dt(t, { month: long ? "long" : "short" }) : String(new Date(t).getFullYear());
      const az = ratio(e.out, e.el);
      o.innerHTML = `<div class="tiles">${this._tile("Arbeitszahl", nf(az, 2), "", "Wärme geteilt durch Strom")}${this._tile("Erzeugte Wärme", kwh(e.out), "kWh")}${this._tile("Stromverbrauch", kwh(e.el), "kWh")}</div>
        ${isFinite(e.first) && this._period === "all" ? `<p class="hint">Aufgezeichnet seit ${dt(e.first, { month: "long", year: "numeric" })}. Der Wert seit Inbetriebnahme oben stammt aus den Zählern der Wärmepumpe.</p>` : ""}
        <h3>Wärme und Strom in kWh</h3><div class="legend"><span><i style="background:var(--s-heat)"></i>Erzeugte Wärme</span><span><i style="background:var(--s-el)"></i>Stromverbrauch</span></div><div class="chart" data-ch="e"></div>
        <h3>Arbeitszahl im Verlauf</h3><div class="chart" data-ch="z"></div>
        ${this._area === "total" ? `<h3>Aufteilung</h3><div class="scroll"><table><tr><th>Bereich</th><th>Wärme kWh</th><th>Strom kWh</th><th>Arbeitszahl</th></tr>${e.split.map(([n, a, b]) => `<tr><td>${n}</td><td>${kwh(a)}</td><td>${kwh(b)}</td><td>${nf(ratio(a, b), 2)}</td></tr>`).join("")}</table></div>` : ""}
        <button class="link" data-table="1">${this._table ? "Tabelle ausblenden" : "Als Tabelle anzeigen"}</button>
        ${this._table ? `<div class="scroll"><table><tr><th>Zeitraum</th><th>Wärme kWh</th><th>Strom kWh</th><th>Arbeitszahl</th></tr>${e.rows.filter((r) => r.out != null || r.el != null).map((r) => `<tr><td>${lab(r.start, true)}</td><td>${kwh(r.out)}</td><td>${kwh(r.el)}</td><td>${nf(ratio(r.out, r.el), 2)}</td></tr>`).join("")}</table></div>` : ""}`;
      const rows = e.rows.map((r) => ({ label: lab(r.start), long: lab(r.start, true), out: r.out, el: r.el, az: ratio(r.out, r.el) }));
      const tip = (r) => `<b>${r.long}</b><br>Wärme ${kwh(r.out)} kWh<br>Strom ${kwh(r.el)} kWh<br>Arbeitszahl ${nf(r.az, 2)}`;
      this._bars(this.$('[data-ch="e"]'), rows, [["out", "var(--s-heat)"], ["el", "var(--s-el)"]], tip, 230);
      this._bars(this.$('[data-ch="z"]'), rows, [["az", "var(--s-eff)"]], tip, 170, az);
    }

    // ----------------------------------------------------------------- Diagramme
    _bars(el, rows, keys, tip, H, ref) {
      const W = Math.max(300, Math.round(el.clientWidth || 800)), L = 44, B = 24, Tp = 12, iw = W - L - 6, ih = H - B - Tp;
      const max = Math.max(0.1, ...rows.flatMap((r) => keys.map(([k]) => r[k] ?? 0)), ref ?? 0), tk = niceTicks(0, max), top = tk.at(-1), y = (v) => Tp + ih - (Math.max(0, v) / top) * ih;
      const slot = iw / rows.length, bw = Math.min(24, Math.max(1.5, (slot * 0.72 - 2 * (keys.length - 1)) / keys.length)), every = Math.ceil(rows.length / Math.max(2, Math.floor(iw / 48)));
      let g = tk.map((t) => `<line class="grid" x1="${L}" x2="${W - 6}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${nf(t, tickDigits(tk))}</text>`).join("");
      rows.forEach((r, i) => {
        const cx = L + slot * (i + 0.5), w = bw * keys.length + 2 * (keys.length - 1);
        keys.forEach(([k, c], j) => { const v = r[k]; if (!(v > 0)) return; const x = cx - w / 2 + j * (bw + 2), h = y(0) - y(v), q = Math.min(4, bw / 2, h); g += `<path fill="${c}" d="M${x} ${y(0)}v${-(h - q)}q0 ${-q} ${q} ${-q}h${bw - 2 * q}q${q} 0 ${q} ${q}v${h - q}Z"/>`; });
        if (i % every === 0) g += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${esc(r.label)}</text>`;
      });
      if (ref) g += `<line x1="${L}" x2="${W - 6}" y1="${y(ref)}" y2="${y(ref)}" stroke="var(--ink2)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${W - 8}" y="${y(ref) - 5}" text-anchor="end" style="fill:var(--ink);paint-order:stroke;stroke:var(--surf);stroke-width:4px">Zeitraum ${nf(ref, 2)}</text>`;
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Balkendiagramm, Werte auch als Tabelle verfügbar"><rect data-hl y="${Tp}" height="${ih}" width="${slot}" fill="var(--soft)" visibility="hidden"/>${g}</svg><div class="tip"></div>`;
      const hl = el.querySelector("[data-hl]");
      this._hover(el, W, (x) => { const i = Math.floor((x - L) / slot), r = rows[i]; if (!r || (r.out == null && r.el == null)) { hl.setAttribute("visibility", "hidden"); return null; } hl.setAttribute("x", L + i * slot); hl.setAttribute("visibility", "visible"); return [L + slot * (i + 0.5), tip(r)]; }, () => hl.setAttribute("visibility", "hidden"));
    }
    _line(el, pts, unit, from, to) {
      const W = Math.max(300, Math.round(el.clientWidth || 700)), H = 240, L = 50, B = 24, Tp = 12, iw = W - L - 10, ih = H - B - Tp;
      const vs = pts.flatMap((p) => [p.v, p.min ?? p.v, p.max ?? p.v]), tk = niceTicks(Math.min(...vs), Math.max(...vs)), lo = tk[0], hi = tk.at(-1);
      const X = (t) => L + ((t - from) / (to - from)) * iw, Y = (v) => Tp + ih - ((v - lo) / (hi - lo)) * ih, dg = tickDigits(tk);
      let g = tk.map((t) => `<line class="grid" x1="${L}" x2="${W - 10}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end">${nf(t, dg)}</text>`).join("") + this._axis(from, to, X, H, iw);
      if (pts[0]?.min != null) g += `<path fill="var(--s-el)" opacity=".12" d="M${pts.map((p) => `${X(p.t)} ${Y(p.max)}`).join("L")}L${[...pts].reverse().map((p) => `${X(p.t)} ${Y(p.min)}`).join("L")}Z"/>`;
      const step = pts[0]?.min == null;
      g += `<path fill="none" stroke="var(--s-el)" stroke-width="2" stroke-linejoin="round" d="M${pts.map((p, i) => (step && i ? `H${X(p.t)}V${Y(p.v)}` : `${i ? "L" : ""}${X(p.t)} ${Y(p.v)}`)).join("")}"/>`;
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf">${g}<g data-cur visibility="hidden"><line y1="${Tp}" y2="${Tp + ih}" stroke="var(--ink2)"/><circle r="5" fill="var(--s-el)" stroke="var(--surf)" stroke-width="2"/></g></svg><div class="tip"></div>`;
      const cur = el.querySelector("[data-cur]");
      this._hover(el, W, (x) => {
        const t = from + ((x - L) / iw) * (to - from); let p = pts[0];
        for (const q of pts) { if (q.t <= t) p = q; else break; }
        cur.setAttribute("visibility", "visible"); cur.firstElementChild.setAttribute("x1", X(p.t)); cur.firstElementChild.setAttribute("x2", X(p.t)); cur.lastElementChild.setAttribute("cx", X(p.t)); cur.lastElementChild.setAttribute("cy", Y(p.v));
        return [X(p.t), `<b>${nf(p.v, unit === "bar" ? 2 : 1)} ${esc(unit)}</b><br>${dt(p.t, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}${p.min != null ? `<br>${nf(p.min)} bis ${nf(p.max)} ${esc(unit)}` : ""}`];
      }, () => cur.setAttribute("visibility", "hidden"));
    }
    _axis(from, to, X, H, iw) {
      const n = Math.max(2, Math.floor(iw / 110)), span = to - from; let g = "";
      for (let i = 0; i < n; i++) { const t = from + (span * (i + 0.5)) / n; g += `<text x="${X(t)}" y="${H - 6}" text-anchor="middle">${span <= 2 * DAY ? dt(t, { hour: "2-digit", minute: "2-digit" }) : span > 200 * DAY ? dt(t, { month: "short", year: "2-digit" }) : dt(t, { day: "2-digit", month: "2-digit" })}</text>`; }
      return g;
    }
    _hover(el, W, at, off) {
      const svg = el.querySelector("svg"), tip = el.querySelector(".tip");
      svg.onpointermove = svg.onpointerdown = (e) => {
        const b = svg.getBoundingClientRect(), r = at(((e.clientX - b.left) / b.width) * W);
        if (!r) { tip.style.display = "none"; return; }
        tip.innerHTML = r[1]; tip.style.display = "block";
        const half = tip.offsetWidth / 2; tip.style.left = `${Math.max(half, Math.min(b.width - half, (r[0] / W) * b.width))}px`;
      };
      svg.onpointerleave = () => { tip.style.display = "none"; off(); };
    }

    // ------------------------------------------------------------------- Verlauf
    _name(id) { const role = Object.keys(this._map).find((r) => this._id(r) === id); return role ? ROLES[role][0] : this._hass.states[id]?.attributes.friendly_name || id; }
    _row(id, name, sel) { const st = this._hass.states[id]; return `<button class="row${ok(st) ? "" : " off"}" data-e="${esc(id)}"${sel == null ? "" : ` aria-pressed="${sel}"`}><span>${esc(name)}</span><span>${esc(this._fmt(st))}</span></button>`; }
    _openDialog(title, roles, only) {
      const ids = only ? [only] : [...new Set(roles.map((r) => this._id(r)).filter((i) => i && this._hass.states[i]))];
      const d = this.$("dialog");
      this._dlg = { title, ids, id: ids[0], range: "24h" };
      d.innerHTML = `<div class="dlg"><header><h2>${esc(title)}</h2><button class="x" aria-label="Schließen">×</button></header>${ids.length ? `<div class="seg" data-ranges></div><h3 data-ht></h3><div class="chart" data-hist style="min-height:120px"></div><p class="hint" data-hh></p><div data-rows></div>` : `<p class="hint">Der MX400 liefert für diese Komponente keine Werte.</p>`}</div>`;
      if (!d.open) d.showModal();
      if (!ids.length) return;
      d.querySelector("[data-ranges]").onclick = (e) => { const b = e.target.closest("[data-r]"); if (b) { this._dlg.range = b.dataset.r; this._drawHist(); } };
      d.querySelector("[data-rows]").onclick = (e) => { const b = e.target.closest("[data-e]"); if (b) { this._dlg.id = b.dataset.e; this._drawHist(); } };
      this._drawHist();
    }
    async _drawHist() {
      const g = this._dlg, d = this.$("dialog"), st = this._hass.states[g.id], q = (s) => d.querySelector(s);
      const unit = st?.attributes.unit_of_measurement || "", cls = st?.attributes.state_class, counter = /^total/.test(cls || "");
      const numeric = !!cls || (!!unit && isFinite(parseFloat(st?.state))), long = !!cls;
      if (!long && /30d|1y/.test(g.range)) g.range = "7d";
      q("[data-ranges]").innerHTML = [["24h", "24 Stunden"], ["7d", "7 Tage"], ["30d", "30 Tage"], ["1y", "1 Jahr"]].map(([k, l]) => `<button data-r="${k}" aria-pressed="${k === g.range}" ${!long && /30d|1y/.test(k) ? "disabled" : ""}>${l}</button>`).join("");
      q("[data-rows]").innerHTML = g.ids.map((i) => this._row(i, this._name(i), i === g.id)).join("");
      q("[data-ht]").textContent = this._name(g.id) + (counter ? " – Zuwachs je Zeitabschnitt" : ""); q("[data-hh]").textContent = "";
      const el = q("[data-hist]"), tok = (g.tok = (g.tok || 0) + 1), to = Date.now(), from = to - { "24h": 1, "7d": 7, "30d": 30, "1y": 365 }[g.range] * DAY;
      const stale = () => this._dlg !== g || g.tok !== tok, none = () => { el.innerHTML = `<p class="hint">Für diesen Zeitraum hat Home Assistant keine Werte aufgezeichnet.</p>`; };
      el.innerHTML = `<p class="hint">Lade Verlauf …</p>`;
      try {
        if (counter) {
          const period = { "24h": "hour", "7d": "day", "30d": "day", "1y": "month" }[g.range];
          const res = await this._stats([g.id], new Date(from), new Date(to), period, ["change"]); if (stale()) return;
          const u = st.attributes.device_class === "energy" ? "kWh" : unit;
          const rows = (res[g.id] || []).map((r) => ({ v: r.change, out: r.change, label: period === "hour" ? dt(r.start, { hour: "2-digit", minute: "2-digit" }) : period === "day" ? dt(r.start, { day: "2-digit", month: "2-digit" }) : dt(r.start, { month: "short" }) }));
          if (!rows.length) return none();
          this._bars(el, rows, [["v", "var(--s-el)"]], (r) => `<b>${nf(r.v)} ${esc(u)}</b><br>${esc(r.label)}`, 240);
          q("[data-hh]").textContent = `Zählerstand jetzt: ${this._fmt(st)}`;
          return;
        }
        if (numeric && g.range !== "24h" && long) {
          const res = await this._stats([g.id], new Date(from), new Date(to), g.range === "1y" ? "day" : "hour", ["mean", "min", "max"]); if (stale()) return;
          const pts = (res[g.id] || []).filter((r) => r.mean != null).map((r) => ({ t: Math.max(r.start, from), v: r.mean, min: r.min, max: r.max }));
          if (!pts.length) return none();
          this._line(el, pts, unit, from, to); q("[data-hh]").textContent = "Linie: Mittelwert. Fläche: Minimum bis Maximum."; return;
        }
        const res = await this._hass.callWS({ type: "history/history_during_period", start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(), entity_ids: [g.id], minimal_response: true, no_attributes: true, significant_changes_only: false }); if (stale()) return;
        const raw = (res[g.id] || []).map((x) => ({ t: Math.max(from, (x.lu ?? x.lc) * 1000), s: x.s }));
        if (!raw.length) return none();
        if (numeric) {
          let pts = raw.filter((x) => isFinite(parseFloat(x.s))).map((x) => ({ t: x.t, v: parseFloat(x.s) }));
          if (!pts.length) return none();
          pts.push({ t: to, v: pts.at(-1).v });
          const vs = pts.map((p) => p.v); this._line(el, pts, unit, from, to);
          q("[data-hh]").textContent = `Minimum ${nf(Math.min(...vs), unit === "bar" ? 2 : 1)} ${unit}, Maximum ${nf(Math.max(...vs), unit === "bar" ? 2 : 1)} ${unit}`; return;
        }
        this._timeline(el, raw, from, to, st, q("[data-hh]"));
      } catch (e) { if (!stale()) el.innerHTML = `<div class="msg crit">Verlauf konnte nicht geladen werden: ${esc(e?.message || e)}</div>`; }
    }
    _timeline(el, raw, from, to, st, hint) {
      const bin = st.entity_id.startsWith("binary_sensor."), W = Math.max(300, el.clientWidth || 700), H = 84, L = 6, iw = W - 12, X = (t) => L + ((t - from) / (to - from)) * iw;
      const lab = (s) => (BAD.has(s) ? "Nicht verfügbar" : this._fmt({ ...st, state: s }));
      const seg = []; for (const r of raw) { if (seg.at(-1)?.s === r.s) continue; if (seg.length) seg.at(-1).e = r.t; seg.push({ s: r.s, t: r.t, e: to }); }
      const sum = {}; seg.forEach((s) => { sum[s.s] = (sum[s.s] || 0) + s.e - s.t; });
      const pal = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2"], keys = Object.keys(sum).filter((k) => !BAD.has(k)).sort();
      const quiet = (k) => /^(off|aus|idle|bereit|inaktiv)$/i.test(k), act = keys.filter((k) => !quiet(k)), col = (k) => (BAD.has(k) ? "var(--line)" : quiet(k) ? "var(--idle)" : bin ? "var(--good)" : pal[act.indexOf(k)] || "var(--ink2)");
      el.innerHTML = `<div class="legend" style="flex-wrap:wrap">${keys.map((k) => `<span><i style="background:${col(k)}"></i>${esc(lab(k))}</span>`).join("")}</div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Zustandsverlauf">${seg.map((s) => `<rect x="${X(s.t)}" y="14" height="34" width="${Math.max(1, X(s.e) - X(s.t))}" fill="${col(s.s)}"/>`).join("")}${this._axis(from, to, X, H, iw)}</svg><div class="tip"></div>`;
      const o = { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" };
      this._hover(el, W, (x) => { const t = from + ((x - L) / iw) * (to - from), s = seg.find((k) => t >= k.t && t < k.e); return s ? [(X(s.t) + X(s.e)) / 2, `<b>${esc(lab(s.s))}</b><br>${dt(s.t, o)} bis ${dt(s.e, o)}`] : null; }, () => {});
      hint.textContent = keys.map((k) => `${lab(k)}: ${nf(sum[k] / 36e5)} h`).join(" · ");
    }

    _renderAll() {
      const s = this.$('[data-sec="all"]'), used = new Set();
      let h = Object.values(COMPONENTS).map(([t, roles]) => { const ids = [...new Set(roles.map((r) => this._id(r)).filter((i) => i && this._hass.states[i] && !used.has(i)))]; ids.forEach((i) => used.add(i)); return ids.length ? `<h3>${esc(t)}</h3><div class="list">${ids.map((i) => this._row(i, this._name(i))).join("")}</div>` : ""; }).join("");
      const en = Object.keys(AREAS).flatMap((a) => Object.keys(PARTS).map((p) => this._id(a + p))).filter((i) => i && this._hass.states[i] && !used.has(i)); en.forEach((i) => used.add(i));
      if (en.length) h += `<h3>Energiezähler</h3><div class="list">${en.map((i) => this._row(i, this._name(i))).join("")}</div>`;
      const rest = this._all.filter((i) => !used.has(i) && this._hass.states[i]).sort((a, b) => this._name(a).localeCompare(this._name(b), "de"));
      if (rest.length) h += `<h3>Weitere Werte vom MX400</h3><div class="list">${rest.map((i) => this._row(i, this._hass.states[i].attributes.friendly_name || i)).join("")}</div>`;
      const miss = Object.keys(ROLES).filter((r) => !this._id(r));
      if (miss.length) h += `<h3>Nicht vom MX400 geliefert</h3><p class="hint">${miss.map((r) => `${esc(ROLES[r][0])} (<code>${r}</code>)`).join(", ")}</p><p class="hint">Falls es dafür doch eine Entität gibt, trage sie in der Karte unter <code>entities</code> mit dem Namen in Klammern ein.</p>`;
      s.innerHTML = h;
    }
  }

  const MODES = { off: "Aus", heating: "Heizen", cooling: "Kühlen", dhw: "Warmwasser", pool: "Pool", pool_heat: "Pool", defrost: "Abtauen", passive_defrost: "Abtauen (passiv)", alarm: "Störung", idle: "Bereit", startup: "Startet", shutoff: "Schaltet ab", test_mode: "Testbetrieb", low: "Niedrig", high: "Hoch", eco: "Eco", air_water: "Luft/Wasser" };

  if (!customElements.get("buderus-heizung-card")) {
    customElements.define("buderus-heizung-card", BuderusHeizungCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "buderus-heizung-card", name: "Buderus Heizung", description: "Anlagenschema, Historie, Energie und Effizienz (MX400)" });
    console.info(`Buderus Heizung Card ${VERSION}`);
  }
})();
