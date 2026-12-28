import { useEffect } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { API_BASE_URL } from '../utils/api'

function bumpLive(payload) {
  window.dispatchEvent(new Event('gd:notifications-updated'))
  window.dispatchEvent(
    new CustomEvent('gd:sidebar-updated', { detail: payload || {} })
  )
  if (['booking', 'refund', 'reschedule'].includes(payload?.type)) {
    window.dispatchEvent(new Event('gd:bookings-updated'))
  }
}

export default function AccountLiveBridge() {
  const { token, refreshUser } = useAuth()
  const toast = useToast()

  useEffect(() => {
    if (!token) return undefined

    const socket = io(API_BASE_URL || undefined, {
      path: '/socket.io',
      auth: { token },
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    })

    const onConnect = () => {
      bumpLive({ type: 'connect' })
    }

    const onStatus = async (payload) => {
      await refreshUser?.()
      if (payload?.title) {
        toast.info(payload.message || payload.title)
      }
    }

    const onNotice = (payload) => {
      bumpLive(payload)
      if (payload?.type === 'offer') {
        window.dispatchEvent(new Event('gd:offers-updated'))
      }
      if (payload?.type === 'booking' && (payload.message || payload.title)) {
        toast.info(payload.message || payload.title)
      }
    }

    const onSidebar = (payload) => {
      bumpLive(payload)
      if (payload?.type === 'offer') {
        window.dispatchEvent(new Event('gd:offers-updated'))
      }
    }

    const onChat = (payload) => {
      bumpLive({ type: 'chat', ...(payload || {}) })
    }

    const onOffer = () => {
      window.dispatchEvent(new Event('gd:offers-updated'))
      bumpLive({ type: 'offer' })
    }

    const onAnnouncement = (payload) => {
      bumpLive({ type: 'announcement', ...(payload || {}) })
      if (payload?.title) toast.info(payload.title)
    }

    socket.on('connect', onConnect)
    socket.on('account:status', onStatus)
    socket.on('notification:new', onNotice)
    socket.on('sidebar:update', onSidebar)
    socket.on('chat:message', onChat)
    socket.on('announcement:new', onAnnouncement)
    socket.on('offer:updated', onOffer)

    return () => {
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [token, refreshUser, toast])

  return null
}
