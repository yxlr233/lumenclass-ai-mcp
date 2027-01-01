import { useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { Brand } from './components/Brand'
import Landing from './pages/Landing'
import Teach from './pages/Teach'
import Live from './pages/Live'
import Integration from './pages/Integration'

function ScrollOnRoute() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1))
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

function NotFound() {
  return (
    <div className="notfound">
      <Brand />
      <div className="notfound__card">
        <div className="notfound__icon"><Compass size={26} /></div>
        <div className="eyebrow">404 · LOST IN CLASS</div>
        <h1>这间教室不在课表上。</h1>
        <p>你访问的页面不存在。也许它被换到了另一间教室，或者链接写错了。</p>
        <Link to="/" className="btn btn--ink"><ArrowLeft size={17} /> 回到课堂首页</Link>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <>
      <ScrollOnRoute />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/teach" element={<Teach />} />
        <Route path="/live" element={<Live />} />
        <Route path="/integrations" element={<Integration />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  )
}
