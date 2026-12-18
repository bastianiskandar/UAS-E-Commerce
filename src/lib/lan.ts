import { networkInterfaces } from 'node:os';

// Virtual adapters (VirtualBox, Hyper-V, WSL, Docker, VMware, VPN) are unreachable from a phone.
const VIRTUAL_ADAPTER = /virtual|vbox|vmware|vethernet|hyper-v|wsl|docker|loopback|tailscale|zerotier|\btap\b|\btun\b/i;
// Default VirtualBox host-only and docker-machine subnets — often named "Ethernet N", so they pass the name filter.
const VIRTUAL_SUBNET = /^192\.168\.(56|99)\./;

function score(name: string, address: string): number {
  let s = 0;
  if (/wi-?fi|wlan|wireless/i.test(name)) s += 4;
  else if (/ethernet|^eth|^en/i.test(name)) s += 2;
  if (address.startsWith('192.168.')) s += 1;
  if (VIRTUAL_SUBNET.test(address)) s -= 10;
  return s;
}

/** The laptop's IPv4 addresses, most likely reachable from a phone on the same Wi-Fi first. */
export function lanAddresses(): string[] {
  const candidates: Array<{ address: string; score: number }> = [];
  for (const [name, entries] of Object.entries(networkInterfaces())) {
    if (VIRTUAL_ADAPTER.test(name)) continue;
    for (const entry of entries ?? []) {
      if (entry.family !== 'IPv4' || entry.internal || entry.address.startsWith('169.254.')) continue;
      candidates.push({ address: entry.address, score: score(name, entry.address) });
    }
  }
  return candidates.sort((a, b) => b.score - a.score).map((c) => c.address);
}

/**
 * Coopera URL for phones. The laptop launcher (Coopera.exe) sets COOPERA_LAN_URL
 * from the adapter that has a gateway — the most accurate source. Otherwise
 * guess from the network interfaces.
 */
export function lanUrl(port: string): string | null {
  const fromLauncher = process.env.COOPERA_LAN_URL;
  if (fromLauncher) return fromLauncher.replace(/\/+$/, '');
  const ip = lanAddresses()[0];
  return ip ? `http://${ip}:${port}` : null;
}
