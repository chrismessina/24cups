import type { CoffeeInfo } from '../api'

// Builds Beanconqueror's "shared bean" import link: a beanconqueror.BeanProto
// protobuf (src/classes/bean/bean.proto in graphefruit/Beanconqueror),
// standard-base64 encoded and split into 400-character shareUserBean<n>
// params. The in-app QR scanner accepts it directly; opened in a browser, the
// beanconqueror.com page offers an "Import now" button that hands it to the app.

const ROASTER = 'Onyx Coffee Lab'
const CHUNK = 400

// Enum values from bean.proto.
const ROAST_UNKNOWN = 0
const ROAST_CUSTOM = 13
const BEAN_MIX_SINGLE_ORIGIN = 1
const BEAN_MIX_BLEND = 2
const ROASTING_TYPE_UNKNOWN = 0

class Writer {
  private buf: number[] = []

  private varint(n: number) {
    while (n > 0x7f) {
      this.buf.push((n & 0x7f) | 0x80)
      n >>>= 7
    }
    this.buf.push(n)
  }

  private tag(field: number, wireType: number) {
    this.varint((field << 3) | wireType)
  }

  /** Writes the field even when empty: proto3 `optional` keeps explicit presence. */
  string(field: number, s: string) {
    this.bytes(field, new TextEncoder().encode(s))
  }

  bytes(field: number, b: Uint8Array) {
    this.tag(field, 2)
    this.varint(b.length)
    for (const x of b) this.buf.push(x)
  }

  enum(field: number, n: number) {
    this.tag(field, 0)
    this.varint(n)
  }

  finish() {
    return new Uint8Array(this.buf)
  }
}

export function beanProto(info: CoffeeInfo, opts: { tastingNotes: boolean; url: string }): Uint8Array {
  // BeanInformation. Every string field is written so the app never sees
  // undefined in nested objects (it only strips undefined at the top level).
  const bi = new Writer()
  bi.string(1, info.origin) // country
  bi.string(2, info.region)
  bi.string(3, '') // farm
  bi.string(4, info.producer) // farmer
  bi.string(5, info.elevation)
  bi.string(6, '') // harvest_time
  bi.string(7, info.variety)
  bi.string(8, info.process) // processing
  bi.string(9, '') // certification

  const w = new Writer()
  w.string(1, info.name)
  w.string(5, ROASTER)
  if (info.roastLevel) {
    w.enum(7, ROAST_CUSTOM)
    w.string(10, info.roastLevel) // roast_custom
  } else {
    w.enum(7, ROAST_UNKNOWN)
  }
  // The importer maps these enums unconditionally, so always send them.
  w.enum(9, /[,/&]/.test(info.origin) ? BEAN_MIX_BLEND : BEAN_MIX_SINGLE_ORIGIN)
  w.enum(22, ROASTING_TYPE_UNKNOWN)
  if (opts.tastingNotes) {
    w.string(11, info.tastingNotes) // aromatics
    if (info.description) w.string(4, info.description) // note
  }
  w.string(18, opts.url)
  w.bytes(21, bi.finish())
  return w.finish()
}

function base64(bytes: Uint8Array) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

/** A link that imports the coffee into Beanconqueror, from a browser or the app's QR scanner. */
export function beanconquerorLink(info: CoffeeInfo, opts: { tastingNotes: boolean; url: string }): string {
  const b64 = base64(beanProto(info, opts))
  const params: string[] = []
  for (let i = 0; i * CHUNK < b64.length; i++) {
    // The app reads params via URLSearchParams and turns spaces back into '+',
    // but encode anyway so '+', '/' and '=' survive every scanner and browser.
    params.push(`shareUserBean${i}=${encodeURIComponent(b64.slice(i * CHUNK, (i + 1) * CHUNK))}`)
  }
  // /app/userbean is where beanconqueror.com/ redirects these links anyway.
  return `https://beanconqueror.com/app/userbean/?${params.join('&')}`
}
