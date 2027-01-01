import { useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { Brand } from './components/Brand'
import AiHome from './pages/AiHome'
import AiLecture from './pages/AiLecture'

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
        <h1>这堂课不在课表上。</h1>
        <p>你访问的页面不存在，或者这堂课已经被清理。回首页让 AI 再开一堂吧。</p>
        <Link to="/" className="btn btn--ink"><ArrowLeft size={17} /> 回到 AI 课堂首页</Link>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <>
      <ScrollOnRoute />
      <Routes>
        <Route path="/" element={<AiHome />} />
        <Route path="/lecture/:id" element={<AiLecture />} />
        {/* Legacy instructor-facing routes are intentionally retired. */}
        <Route path="/teach" element={<Navigate to="/" replace />} />
        <Route path="/integrations" element={<Navigate to="/" replace />} />
        <Route path="/live" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  )
}
