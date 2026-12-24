/** Which of this computer's addresses other devices should use. */
const OTHER = /^(utun|tun|tap|ppp|wg|ipsec|tailscale|zt|docker|br-|bridge|veth|virbr|vmnet|vbox|awdl|llw|anpi|vethernet)|vpn|virtual|hyper-v|wsl|loopback/i;
const PHYSICAL = /^(en|eth|wlan|wl|wi-?fi|ethernet|local area)/i;

const rank = ({ name }) => (OTHER.test(name) ? 2 : PHYSICAL.test(name) ? 0 : 1);

// Real network adapters first, VPNs and virtual ones last.
function listAddresses(interfaces) {
  const found = [];
  for (const [name, entries] of Object.entries(interfaces || {})) {
    for (const entry of entries || []) {
      const isIPv4 = entry.family === 'IPv4' || entry.family === 4;
      // 169.254 means the adapter never got an address.
      if (isIPv4 && !entry.internal && !entry.address.startsWith('169.254.')) {
        found.push({ name, address: entry.address });
      }
    }
  }
  return found.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, undefined, { numeric: true }));
}

// The operator's choice while it exists, otherwise the best one, or null offline.
function pickAddress(addresses, preferred) {
  return (addresses.find((entry) => entry.address === preferred) || addresses[0])?.address || null;
}

module.exports = { listAddresses, pickAddress };
