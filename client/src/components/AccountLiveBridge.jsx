import { useEffect } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { API_BASE_URL } from '../utils/api'

export default function AccountLiveBridge() {
  const { token, refreshUser } = useAuth()
  const toast = useToast()

  useEffect(() => {
    if (!token) return undefined

    const socket = io(API_BASE_URL || '/', {
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling'],
    })

    const onStatus = async (payload) => {
      await refreshUser?.()
      if (payload?.title) {
        toast.info(payload.message || payload.title)
      }
    }

    const onNotice = (payload) => {
      window.dispatchEvent(new Event('gd:notifications-updated'))
      if (payload?.type === 'offer') {
        window.dispatchEvent(new Event('gd:offers-updated'))
      }
      if (payload?.type === 'booking' && (payload.message || payload.title)) {
        toast.info(payload.message || payload.title)
      }
    }

    const onOffer = () => {
      window.dispatchEvent(new Event('gd:offers-updated'))
    }

    const onAnnouncement = (payload) => {
      window.dispatchEvent(new Event('gd:notifications-updated'))
      if (payload?.title) toast.info(payload.title)
    }

    socket.on('account:status', onStatus)
    socket.on('notification:new', onNotice)
    socket.on('announcement:new', onAnnouncement)
    socket.on('offer:updated', onOffer)

    return () => {
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [token, refreshUser, toast])


  return null
}
