/* ==========================================================================
   Lógica Interactiva — Exposición Redes II (10 Diapositivas)
   ========================================================================== */

let currentSlide = 1;
const totalSlides = 10;

function buildDots() {
  const wrap = document.getElementById('slideDots');
  wrap.innerHTML = '';
  for (let i = 1; i <= totalSlides; i++) {
    const b = document.createElement('button');
    b.id = 'dot-' + i;
    b.textContent = i;
    b.className = 'dot-btn';
    b.onclick = () => goSlide(i);
    wrap.appendChild(b);
  }
}

function goSlide(n) {
  currentSlide = Math.max(1, Math.min(totalSlides, n));
  for (let i = 1; i <= totalSlides; i++) {
    document.getElementById('slide-' + i).classList.toggle('active', i === currentSlide);
    document.getElementById('dot-' + i).classList.toggle('active', i === currentSlide);
  }
  document.getElementById('slideCounter').textContent = `${currentSlide} / ${totalSlides}`;
  document.getElementById('progressBar').style.width = `${(currentSlide / totalSlides) * 100}%`;
}

function nextSlide() { goSlide(currentSlide + 1); }
function prevSlide() { goSlide(currentSlide - 1); }

function toggleTheme() {
  document.body.classList.toggle('light-theme');
  const isLight = document.body.classList.contains('light-theme');
  document.getElementById('themeBtn').textContent = isLight ? '🌙 Modo Oscuro' : '☀️ Modo Claro';
}

document.addEventListener('keydown', (e) => {
  if (e.target.isContentEditable) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); nextSlide(); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); prevSlide(); }
});

/* ==================== CRONÓMETRO 15 MIN ==================== */
let secondsLeft = 15 * 60;
let timerId = null;

function toggleTimer() {
  const btn = document.getElementById('timerBtn');
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
    btn.textContent = '▶ Reanudar';
  } else {
    btn.textContent = '⏸ Pausar';
    timerId = setInterval(() => {
      if (secondsLeft > 0) secondsLeft--;
      const m = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
      const s = String(secondsLeft % 60).padStart(2, '0');
      document.getElementById('timerDisplay').textContent = `${m}:${s}`;
    }, 1000);
  }
}

/* ==================== SLIDE 3: TOPOLOGÍA + CONFIG + SIMULACIÓN ==================== */
let s3MplsDown = false;
let s3Anim = null;

function s3ToggleMpls() {
  s3MplsDown = document.getElementById('s3MplsCut').checked;
  const txt = document.getElementById('s3MplsTxt');
  txt.textContent = s3MplsDown ? 'MPLS: CORTADO' : 'MPLS: ACTIVO';
  txt.className = s3MplsDown ? 'c-error' : 'c-success';

  const mb = document.getElementById('s3-mbadge');
  mb.textContent = s3MplsDown ? 'CAÍDO · Sin Hellos' : 'ACTIVO · OSPF Costo 10';
  mb.setAttribute('fill', s3MplsDown ? 'var(--error)' : 'var(--success)');

  const vb = document.getElementById('s3-vbadge');
  vb.textContent = s3MplsDown
    ? 'VPN IPsec + CGNAT · ACTIVO FAILOVER (Costo 100 · UDP 4500)'
    : 'VPN IPsec + CGNAT · BACKUP (Costo 100 · UDP 4500)';
  vb.setAttribute('fill', s3MplsDown ? 'var(--success)' : 'var(--text)');

  ['s3-ml', 's3-mr'].forEach(id => {
    const el = document.getElementById(id);
    el.setAttribute('stroke', s3MplsDown ? 'var(--error)' : 'var(--primary)');
    if (s3MplsDown) el.setAttribute('stroke-dasharray', '4 6');
    else el.removeAttribute('stroke-dasharray');
  });
  ['s3-vl', 's3-vr'].forEach(id => document.getElementById(id).classList.toggle('flow-active', s3MplsDown));
}

const s3Configs = {
  'jul-fw': {
    title: 'JUL-FW-01 — FortiGate 60F / Cisco 2911 (Borde Juliaca)',
    desc: 'Firewall perimetral con IP Pública Fija (Movistar 200M). Ejecuta NAT/PAT Overload (ACL 10), bloquea salida WAN de CCTV (ACL 110), recibe el túnel Backup VPN IPsec (NAT-T UDP 4500) y propaga 0.0.0.0/0 por OSPF.',
    cfg: `interface GigabitEthernet0/2  ! WAN Movistar IP Fija
 ip address 200.48.120.10 255.255.255.252
 ip nat outside
 ip access-group 110 out
access-list 110 deny ip 10.10.40.0 0.0.0.255 any  ! CCTV Sin WAN
access-list 110 permit ip any any
ip nat inside source list 10 interface Gi0/2 overload
router ospf 1
 default-information originate`
  },
  'pun-fw': {
    title: 'PUN-FW-01 — FortiGate 40F / Cisco 2911 (Borde Puno)',
    desc: 'Firewall de borde en Puno conectado a Claro 100M + Entel 4G LTE (CGNAT 100.64/10). Actúa como INICIADOR del túnel IPsec con NAT-T UDP 4500 hacia Juliaca, aplica NAT/PAT local hacia SUNAT y bloquea CCTV.',
    cfg: `interface Tunnel0  ! Backup VPN IPsec (NAT-T UDP 4500)
 ip address 172.16.255.2 255.255.255.252
 ip ospf cost 100  ! Backup automático si cae MPLS (Costo 10)
access-list 110 deny ip 10.20.40.0 0.0.0.255 any
access-list 110 permit ip any any
ip nat inside source list 10 interface Gi0/2 overload`
  },
  'jul-core': {
    title: 'JUL-SWL3-CORE-01 — Switch Capa 3 (Cisco CBS350 / 3560-24PS)',
    desc: 'Núcleo L3 de Juliaca: enruta entre las 7 VLANs por hardware mediante SVIs (.1), entrega IPs por DHCP local, es Root Bridge de RSTP (802.1w) y bloquea a los Invitados con ACL 150 en Vlan50 in.',
    cfg: `ip routing
interface Vlan50  ! Invitados / Transportistas
 ip address 10.10.50.1 255.255.255.0
 ip access-group 150 in
access-list 150 deny ip 10.10.50.0 0.0.0.255 10.10.0.0 0.0.255.255
access-list 150 deny ip 10.10.50.0 0.0.0.255 10.20.0.0 0.0.255.255
access-list 150 permit ip 10.10.50.0 0.0.0.255 any
spanning-tree vlan 10,20,30,40,50,60,99 root primary`
  },
  'pun-core': {
    title: 'PUN-SWL3-01 — Switch Capa 3 Sucursal Puno',
    desc: 'Núcleo L3 de Puno: aloja SVIs 10.20.{10..99}.1/24, DHCP local autónomo (Puno sigue facturando si cae la WAN), OSPF Área 0 y ACL 150 para aislar transportistas.',
    cfg: `ip routing
ip dhcp excluded-address 10.20.20.1 10.20.20.49
ip dhcp pool PUN-VENTAS
 network 10.20.20.0 255.255.255.0
 default-router 10.20.20.1
 dns-server 10.10.60.10
router ospf 1
 passive-interface Vlan20
 network 10.20.0.0 0.0.255.255 area 0`
  },
  'jul-acc': {
    title: 'Switches de Acceso L2 PoE+ (TL-SG2428P / Cisco 2960-24TT)',
    desc: 'Conectan PCs, cámaras CCTV y APs Wi-Fi 6 con PoE+ (IEEE 802.3at). Protegidos con Rapid-PVST+ (802.1w), PortFast, BPDU Guard, Port-Security (máx. 2 MAC sticky) y gestión exclusiva en VLAN 99 por SSHv2.',
    cfg: `spanning-tree mode rapid-pvst
interface GigabitEthernet0/1
 switchport mode trunk
 switchport trunk allowed vlan 10,20,30,40,50,99
interface FastEthernet0/2
 switchport mode access
 switchport access vlan 20
 spanning-tree portfast
 spanning-tree bpduguard enable
 switchport port-security maximum 2
 switchport port-security mac-address sticky`
  },
  'mpls': {
    title: 'Nube MPLS L3 VPN — Enlace Principal (50 Mbps Simétrico)',
    desc: 'Ruta principal entre Juliaca y Puno (45 km PE-3S, Movistar / Optical Networks). Ofrece QoS y SLA garantizados para ERP/WMS y GRE SUNAT con Costo OSPF = 10 y SIN NAT (NAT Exemption).',
    cfg: `! Enlaces de tránsito /30 hacia CPE MPLS:
! Juliaca: 172.16.0.4/30 (Core .5 ↔ CPE .6)
! Puno:    172.16.0.8/30 (Core .9 ↔ CPE .10)
interface GigabitEthernet0/0
 ip ospf cost 10  ! Ruta preferida en OSPF Área 0
! Verificación: show ip ospf neighbor → State: FULL`
  },
  'vpn': {
    title: 'Respaldo VPN IPsec IKEv2 + CGNAT NAT-T (UDP 4500)',
    desc: 'Si MPLS cae, OSPF activa en <10 s el túnel VTI 172.16.255.0/30 (Costo 100) cifrado con AES-256/SHA-256. Como el 4G/LTE de Puno tiene CGNAT (100.64.0.0/10), Puno inicia el túnel usando NAT-T UDP 4500 hacia la IP fija de Juliaca.',
    cfg: `! Fase 1: IKEv2 (UDP 500) + Detección CGNAT
! Fase 2: ESP AES-256 / SHA-256 envuelto en UDP 4500 (RFC 3947)
! NAT Exemption: NO-NAT para 10.10.0.0/16 ↔ 10.20.0.0/16
! Dead Peer Detection (DPD): 10 s → failover automático`
  },
  'erp': {
    title: 'Data Center Juliaca — VLAN 60 (10.10.60.0/24)',
    desc: 'Aloja JUL-SRV-ERP-01 (10.10.60.10: ERP/WMS + Preventa + DNS interno RFC 1035) y JUL-SRV-MON-01 (10.10.60.20: Zabbix open-source SNMPv3 authPriv + Syslog RFC 5424).',
    cfg: `! JUL-SRV-ERP-01: 10.10.60.10/24 (GW 10.10.60.1)
!   Puertos permitidos desde V20/V30: TCP 443, 8080, UDP 53
! JUL-SRV-MON-01: 10.10.60.20/24
!   SNMPv3 UDP 161/162 (authPriv) + Syslog UDP 514`
  },
  'wifi': {
    title: 'Access Points Wi-Fi 6 (IEEE 802.11ax — EAP610)',
    desc: '3 APs en Juliaca y 2 en Puno alimentados por PoE+. Diseñados para atravesar pasillos con racks metálicos y bebidas (Picking WMS VLAN 30) y aislar a transportistas/visitantes (VLAN 50 + Client Isolation).',
    cfg: `! Puerto Switch hacia AP: Trunk IEEE 802.1Q (PoE+ 802.3at)
! SSID "WMS-ALMACEN"     → VLAN 30 (WPA3, solo ERP)
! SSID "TRANSPORTISTAS"  → VLAN 50 (Client Isolation + ACL 150)
! Gestión APs            → VLAN 99 (.21, .22, .23)`
  },
  'cctv': {
    title: 'CCTV Control de Mermas — VLAN 40 (Sin Salida WAN)',
    desc: '12 cámaras IP PoE+ en Juliaca y 6 en Puno + NVR local (.40.10). El video se graba localmente en Capa 2 con compresión H.265 sin saturar el firewall ni exponerse a Internet (bloqueado por ACL 110).',
    cfg: `! VLAN 40: 10.10.40.0/24 (JUL) y 10.20.40.0/24 (PUN)
! NVR Local: 10.X.40.10 (Estático)
! ACL 110 en FW: deny ip 10.X.40.0 0.0.0.255 any
! Resultado validado en .pkt: ping 203.0.113.10 → 0/4 (BLOQUEADO)`
  },
  'ospf': {
    title: 'OSPFv2 Área 0 (RFC 2328) + Hardening SSHv2 (RFC 4251)',
    desc: 'Enrutamiento dinámico en Área 0 con convergencia <10 s (MPLS Costo 10 → VPN Costo 100) y gestión segura exclusivamente por SSHv2 + SSL-VPN con MFA en VLAN 99.',
    cfg: `ip ssh version 2
line vty 0 15
 login local
 transport input ssh  ! Telnet TCP 23 prohibido
router ospf 1
 passive-interface default
 no passive-interface Gi0/0`
  },
  'jul-cpe-inet': {
    title: 'JUL-CPE-INET — Fibra Empresarial Movistar 200 Mbps',
    desc: 'Enlace principal de Internet en Juliaca con IP Pública Fija (200.48.120.10/30). Permite salida a SUNAT/Web y actúa como punto de recepción fijo para el túnel VPN iniciado desde Puno (CGNAT).',
    cfg: `! IP Pública Fija WAN1 Juliaca: 200.48.120.10/30
! Respaldo WAN2 Juliaca: Claro/Entel 100 Mbps (Failover SD-WAN)
! OPEX WAN Total ambas sedes: S/ 2,470/mes (ahorra 44% vs doble MPLS)`
  }
};

function s3Inspect(key) {
  const d = s3Configs[key];
  if (!d) return;
  document.getElementById('s3Narration').innerHTML = `<div class="c-primary" style="font-weight:700">${d.title}</div><div>${d.desc}</div>`;
  document.getElementById('s3ConfigTitle').textContent = 'Configuración Aplicada — ' + d.title.split('—')[0].trim();
  document.getElementById('s3ConfigCode').textContent = d.cfg;
}

function s3Play(mode) {
  if (s3Anim) clearInterval(s3Anim);
  const dot = document.getElementById('s3Dot');
  const xmk = document.getElementById('s3X');
  const nar = document.getElementById('s3Narration');
  const cfgT = document.getElementById('s3ConfigTitle');
  const cfgC = document.getElementById('s3ConfigCode');
  xmk.setAttribute('opacity', '0');

  let pts = [], col = 'var(--primary)', blocked = false, msg = '', ctitle = '', ccode = '';
  if (mode === 'erp' && !s3MplsDown) {
    pts = [[676, 463], [800, 372], [800, 292], [800, 62], [560, 62], [320, 62], [320, 292], [446, 290]];
    col = 'var(--primary)';
    msg = '<div class="c-success" style="font-weight:700">✅ Ruta Principal MPLS (Costo OSPF 10) — Ping .pkt: 4/4 OK</div><div>PUN-PC-VENTAS (10.20.20.10) → PUN-SW-ACC → PUN-SWL3 → CPE-MPLS → Nube MPLS 50M (QoS/SLA, sin NAT) → JUL-SWL3 → ERP/WMS (10.10.60.10).</div>';
    ctitle = 'Configuración Activa: OSPF Área 0 + MPLS (Sin NAT)';
    ccode = `PUN-SWL3-01# show ip route 10.10.60.0
O 10.10.60.0/24 [110/12] via 172.16.0.10, Gi0/0 (MPLS Cost 10)
! NAT Exemption activo: IP origen 10.20.20.10 llega intacta al ERP`;
  } else if (mode === 'erp' && s3MplsDown) {
    pts = [[676, 463], [800, 372], [800, 292], [980, 210], [980, 116], [560, 116], [140, 116], [140, 210], [320, 292], [446, 290]];
    col = 'var(--purple)';
    msg = '<div class="c-success" style="font-weight:700">✅ Failover Automático OSPF (&lt;10 s) — VPN IPsec + CGNAT NAT-T</div><div>Al caer MPLS, OSPF activa <strong>VPN IPsec (Costo 100, AES-256)</strong>. PUN-FW-01 inicia el túnel con <strong>NAT-T UDP 4500</strong> atravesando CGNAT hacia la IP fija de Juliaca → ERP operativo sin cortes.</div>';
    ctitle = 'Configuración Activa: Failover OSPF → VPN IPsec (NAT-T 4500)';
    ccode = `PUN-FW-01# show ip ospf neighbor
10.10.0.1  FULL  172.16.255.1  Tunnel0 (Costo 100)
! Encapsulación: [IP ISP] → [UDP 4500 NAT-T] → [ESP AES-256] → [ERP]`;
  } else if (mode === 'sunat') {
    pts = [[676, 463], [800, 372], [800, 292], [980, 210], [980, 62], [560, 116]];
    col = 'var(--success)';
    msg = '<div class="c-success" style="font-weight:700">✅ Salida Directa SUNAT / GRE (NAT/PAT RFC 3022) — Ping .pkt: 4/4 OK</div><div>PUN-PC-VENTAS sale por su fibra local (Claro 100M) haciendo PAT en PUN-FW-01 sin consumir ancho de banda MPLS.</div>';
    ctitle = 'Configuración Activa: NAT / PAT Overload (PUN-FW-01)';
    ccode = `PUN-FW-01(config)# ip nat inside source list 10 interface Gi0/2 overload
PUN-FW-01# show ip nat translations
Inside Local: 10.20.20.10:51234 → Inside Global: 190.119.64.138:51234`;
  } else if (mode === 'inv') {
    pts = [[249, 463], [195, 372], [320, 292]];
    col = 'var(--error)'; blocked = true;
    msg = '<div class="c-error" style="font-weight:700">🛑 Bloqueado por ACL 150 (Vlan50 in) — Ping .pkt: 0/4</div><div>Transportista/Invitado (10.10.50.10) intenta alcanzar ERP (10.10.60.10) → descartado en JUL-SWL3-CORE-01 y registrado en Syslog (10.10.60.20).</div>';
    ctitle = 'Configuración Activa: ACL 150 (JUL-SWL3-CORE-01)';
    ccode = `interface Vlan50
 ip access-group 150 in
access-list 150 deny ip 10.10.50.0 0.0.0.255 10.10.0.0 0.0.255.255 (MATCH!)
access-list 150 permit ip 10.10.50.0 0.0.0.255 any`;
  } else if (mode === 'cctv') {
    pts = [[97, 463], [195, 372], [320, 292], [140, 210]];
    col = 'var(--error)'; blocked = true;
    msg = '<div class="c-error" style="font-weight:700">🛑 Bloqueado por ACL 110 (JUL-FW-01) — Ping .pkt: 0/4</div><div>Cámara CCTV (10.10.40.10) intenta salir a Internet → bloqueada en el Firewall perimetral. El video permanece aislado en Capa 2.</div>';
    ctitle = 'Configuración Activa: ACL 110 (JUL-FW-01)';
    ccode = `interface GigabitEthernet0/2
 ip access-group 110 out
access-list 110 deny ip 10.10.40.0 0.0.0.255 any (MATCH!)
access-list 110 permit ip any any`;
  }

  dot.setAttribute('fill', col);
  dot.setAttribute('opacity', '1');
  nar.innerHTML = msg;
  cfgT.textContent = ctitle;
  cfgC.textContent = ccode;

  let idx = 0;
  function step() {
    if (idx >= pts.length) {
      clearInterval(s3Anim);
      if (blocked) {
        const [lx, ly] = pts[pts.length - 1];
        xmk.setAttribute('x', lx);
        xmk.setAttribute('y', ly + 8);
        xmk.setAttribute('opacity', '1');
        dot.setAttribute('opacity', '0');
      }
      return;
    }
    dot.setAttribute('cx', pts[idx][0]);
    dot.setAttribute('cy', pts[idx][1]);
    idx++;
  }
  step();
  s3Anim = setInterval(step, 620);
}

/* ==================== SLIDE 6: ACL TESTER ==================== */
function s6Test(k) {
  const el = document.getElementById('s6Result');
  if (k === 'inv') {
    el.innerHTML = '<strong class="c-error">🛑 BLOQUEADO (0/4 en Packet Tracer):</strong> <code>ACL 150</code> en <code>Vlan50 in</code> → <code>deny ip 10.10.50.0 0.0.0.255 10.10.0.0 0.0.255.255</code>. Los transportistas/invitados solo salen a Internet.';
  } else if (k === 'cctv') {
    el.innerHTML = '<strong class="c-error">🛑 BLOQUEADO (0/4 en Packet Tracer):</strong> <code>ACL 110</code> en <code>JUL-FW-01</code> → <code>deny ip 10.10.40.0 0.0.0.255 any</code>. Las 18 cámaras graban localmente en L2 sin exponerse a Internet.';
  } else {
    el.innerHTML = '<strong class="c-success">✅ PERMITIDO (4/4 en Packet Tracer):</strong> <code>PUN-PC-VENTAS (10.20.20.10)</code> → <code>JUL-SRV-ERP (10.10.60.10)</code> TCP 443/8080 por MPLS/OSPF sin NAT.';
  }
}

/* ==================== SLIDE 7: CGNAT TOGGLE ==================== */
function setCgnatMode(withNatt) {
  const box = document.getElementById('cgnatBox');
  document.getElementById('btnNatt').className = withNatt ? 'btn btn-primary' : 'btn';
  document.getElementById('btnNoNatt').className = !withNatt ? 'btn btn-error' : 'btn';
  if (!withNatt) {
    box.innerHTML = `<div class="c-error font-mono" style="font-weight:700">❌ SIN NAT-T: [IP Pública ISP] → [ESP (Protocolo IP 50 — ¡SIN PUERTOS!)] → [Datos ERP Cifrados]</div>
    <div>El router CGNAT del ISP en Puno (100.64.0.0/10) necesita números de puerto TCP/UDP para devolver respuestas. Al ver ESP sin puertos, <strong>descarta el paquete y el túnel VPN falla</strong>.</div>`;
  } else {
    box.innerHTML = `<div class="c-success font-mono" style="font-weight:700">✅ CON NAT-T (RFC 3947): [IP Pública ISP] → [UDP Puerto 4500] → [ESP] → [Datos ERP Cifrados AES-256]</div>
    <div><strong>Solución adoptada:</strong> Solo Juliaca paga IP Pública Fija (200.48.120.10). <strong>Puno siempre inicia</strong> la conexión saliente envolviendo ESP en <strong>UDP 4500</strong>, atravesando el CGNAT de Entel/Claro sin problemas.</div>`;
  }
}

/* ==================== SLIDE 9: TROUBLESHOOTING ==================== */
const s9Cases = [
  { t: '1. Pérdida del enlace WAN entre Juliaca y Puno', osi: 'Capa 1 (LEDs CPE MPLS) → Capa 3 (show ip ospf neighbor / show ip route) → VPN IPsec (UDP 500/4500 + NAT Exemption).', cmd: 'JUL-FW-01# show ip ospf neighbor  |  ping 10.10.60.10 (desde Puno)', fix: 'Validar convergencia automática OSPF hacia Túnel VPN Backup (Costo 100, VTI 172.16.255.0/30) y abrir ticket al operador MPLS.' },
  { t: '2. Invitados / Transportistas acceden a recursos internos', osi: 'Capa 2 (SSID mapeado a VLAN 50 en AP + puerto Trunk 802.1Q) → Capa 3/4 (Orden secuencial Top-Down en ACL 150).', cmd: 'JUL-SWL3-CORE-01# show access-lists 150  (verificar contador matches en DENY)', fix: 'Colocar DENY VLAN 50 → 10.10/16 y 10.20/16 ANTES del PERMIT any hacia WAN; activar Client Isolation y comprobar bloqueo 0/4.' },
  { t: '3. Equipos no obtienen dirección IP (APIPA 169.254.x.x)', osi: 'Capa 1/2 (puerto en VLAN correcta con show vlan brief) → Seguridad L2 (DHCP Snooping: uplink debe ser trusted) → Pool DHCP.', cmd: 'JUL-SWL3-CORE-01# show ip dhcp pool  |  PC> ipconfig /renew', fix: 'Marcar puerto uplink como ip dhcp snooping trust, verificar espacio libre en el pool y confirmar entrega de IP/GW/DNS.' },
  { t: '4. Cámaras CCTV saturan la red', osi: 'Monitoreo (gráficos de interfaz en Zabbix SNMPv3) → Segmentación L2 (cámaras y NVR juntos en VLAN 40) → QoS WAN.', cmd: 'Zabbix (10.10.60.20) → Alerta interfaz >80%  |  show vlan id 40', fix: 'Asegurar grabación local en Capa 2 (sin subir al firewall), activar compresión H.265 / sub-stream remoto y QoS priorizando ERP/GRE.' },
  { t: '5. Un Switch deja de responder', osi: 'Capa 1 (Energía eléctrica y estado de UPS) → Gestión VLAN 99 (ping/SSH 10.10.99.11) → Forense en Zabbix/Syslog.', cmd: 'ping 10.10.99.11  |  show interfaces status err-disabled', fix: 'Revisar último uptime SNMP y logs Syslog (10.10.60.20) para identificar corte eléctrico, bucle RSTP (802.1w) o err-disable por Port-Security.' }
];

function s9Show(i) {
  document.querySelectorAll('.s9-btn').forEach((b, idx) => {
    b.className = idx === i ? 's9-btn btn btn-primary' : 's9-btn btn';
  });
  const c = s9Cases[i];
  document.getElementById('s9Panel').innerHTML = `
    <div class="c-primary" style="font-size:14px;font-weight:700">${c.t}</div>
    <div><strong>Diagnóstico ordenado (OSI):</strong> ${c.osi}</div>
    <pre class="cli">${c.cmd}</pre>
    <div><strong class="c-success">Acción Correctiva y Verificación:</strong> ${c.fix}</div>
  `;
}

window.addEventListener('DOMContentLoaded', () => {
  buildDots();
  goSlide(1);
  setCgnatMode(true);
  s9Show(0);
});
