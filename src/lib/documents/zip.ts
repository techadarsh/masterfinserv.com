/**
 * A plain ZIP without compression: PDFs and photos do not get smaller, and only a small piece is in memory.
 * Names are our own ASCII names, sizes stay far below the 4 GB where ZIP64 would be needed.
 */
export type Entry = { name: string; size: number; crc: number; read: () => AsyncIterable<Buffer> | Iterable<Buffer> }

const dosTime = (at: Date): [number, number] => {
  const t = new Date(at.getTime() + 5.5 * 3600_000) // the clock in India
  return [
    (t.getUTCHours() << 11) | (t.getUTCMinutes() << 5) | (t.getUTCSeconds() >> 1),
    ((t.getUTCFullYear() - 1980) << 9) | ((t.getUTCMonth() + 1) << 5) | t.getUTCDate(),
  ]
}

const VERSION = 20

export async function* zip(entries: AsyncIterable<Entry> | Iterable<Entry>, at = new Date()): AsyncGenerator<Buffer> {
  const [time, date] = dosTime(at)
  const list: Buffer[] = []
  let offset = 0
  for await (const { name, size, crc, read } of entries) {
    const file = Buffer.from(name, 'latin1')
    const common = Buffer.alloc(26)
    common.writeUInt16LE(VERSION, 0)
    common.writeUInt16LE(0, 2) // flags
    common.writeUInt16LE(0, 4) // stored
    common.writeUInt16LE(time, 6)
    common.writeUInt16LE(date, 8)
    common.writeUInt32LE(crc, 10)
    common.writeUInt32LE(size, 14)
    common.writeUInt32LE(size, 18)
    common.writeUInt16LE(file.length, 22)
    common.writeUInt16LE(0, 24)

    const start = Buffer.alloc(4)
    start.writeUInt32LE(offset)
    // Version of the maker, the shared part, no comment, disk 0, no attributes, then where the file begins.
    list.push(Buffer.concat([Buffer.from('PK\x01\x02', 'latin1'), Buffer.from([VERSION, 0]), common, Buffer.alloc(10), start, file]))

    yield Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), common, file])
    yield* read()
    offset += 30 + file.length + size
  }
  const directory = Buffer.concat(list)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 0, 'latin1')
  end.writeUInt16LE(list.length, 8)
  end.writeUInt16LE(list.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  yield directory
  yield end
}
