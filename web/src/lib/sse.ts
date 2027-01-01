export interface SseCallbacks {
  onEvent: (event: string, data: unknown) => void
}

/** Parse a text/event-stream response from fetch. */
export async function consumeSse(response: Response, callbacks: SseCallbacks): Promise<void> {
  if (!response.body)
    throw new Error('服务器没有返回流式响应')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done)
        break
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
      let boundary = buffer.indexOf('\n\n')
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        boundary = buffer.indexOf('\n\n')
        let event = 'message'
        const dataLines: string[] = []
        for (const line of block.split('\n')) {
          if (line.startsWith('event:'))
            event = line.slice(6).trim()
          else if (line.startsWith('data:'))
            dataLines.push(line.slice(5).trimStart())
        }
        if (!dataLines.length)
          continue
        const raw = dataLines.join('\n')
        let data: unknown = raw
        try {
          data = JSON.parse(raw)
        }
        catch {
          // Keep plain text payloads as-is.
        }
        callbacks.onEvent(event, data)
      }
    }
  }
  finally {
    reader.releaseLock()
  }
}
