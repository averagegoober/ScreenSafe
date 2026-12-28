import http from 'node:http'
import { readFileSync } from 'node:fs'
const files = ['/benchmark.html', '/dynamic.html', '/frame.html']
http
  .createServer((req, res) => {
    const path = req.url === '/' ? '/dynamic.html' : req.url
    if (!files.includes(path)) {
      res.writeHead(404)
      return res.end()
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(readFileSync(new URL('.' + path, import.meta.url)))
  })
  .listen(8048, '127.0.0.1', () =>
    console.log('http://127.0.0.1:8048/dynamic.html and /benchmark.html')
  )
