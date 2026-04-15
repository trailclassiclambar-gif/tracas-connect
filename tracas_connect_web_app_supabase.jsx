import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  'YOUR_SUPABASE_URL',
  'YOUR_SUPABASE_ANON_KEY'
)

export default function App() {
  const [user, setUser] = useState(null)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [view, setView] = useState('chat')
  const [products, setProducts] = useState([])
  const [events, setEvents] = useState([])
  const [location, setLocation] = useState(null)

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user))
    fetchMessages()
    fetchProducts()
    fetchEvents()
    trackLocation()

    const channel = supabase
      .channel('realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
        setMessages(prev => [...prev, payload.new])
      })
      .subscribe()

    return () => supabase.removeChannel(channel)
  }, [])

  async function fetchMessages() {
    const { data } = await supabase.from('messages').select('*').order('created_at')
    setMessages(data || [])
  }

  async function fetchProducts() {
    const { data } = await supabase.from('products').select('*')
    setProducts(data || [])
  }

  async function fetchEvents() {
    const { data } = await supabase.from('events').select('*')
    setEvents(data || [])
  }

  function trackLocation() {
    navigator.geolocation.watchPosition(async pos => {
      const coords = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude
      }
      setLocation(coords)

      if (user) {
        await supabase.from('locations').upsert({
          member_id: user.id,
          lat: coords.lat,
          lng: coords.lng,
          status: 'riding'
        })
      }
    })
  }

  async function sendMessage() {
    if (!text) return
    await supabase.from('messages').insert({ message: text, sender_id: user.id })
    setText('')
  }

  async function sendSOS() {
    if (!location) return alert('Lokasi belum aktif')

    await supabase.from('messages').insert({
      message: `🚨 SOS dari ${user.email} di lokasi ${location.lat}, ${location.lng}`,
      sender_id: user.id
    })

    alert('SOS terkirim ke komunitas!')
  }

  async function login() {
    const email = prompt('Email:')
    const password = prompt('Password:')
    await supabase.auth.signInWithPassword({ email, password })
    location.reload()
  }

  async function register() {
    const email = prompt('Email:')
    const password = prompt('Password:')
    await supabase.auth.signUp({ email, password })
    alert('Cek email verifikasi')
  }

  if (!user) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-black text-white">
        <h1 className="text-3xl mb-4">TRACAS CONNECT</h1>
        <button onClick={login} className="bg-yellow-500 px-4 py-2 m-2">Login</button>
        <button onClick={register} className="border px-4 py-2 m-2">Register</button>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-black text-white">
      <div className="p-3 border-b border-gray-700 flex justify-between">
        <h1>TRACAS CONNECT</h1>
        <button onClick={() => supabase.auth.signOut().then(()=>location.reload())}>Logout</button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {view === 'chat' && (
          <div>
            {messages.map(msg => (
              <div key={msg.id} className="mb-2">
                <span className="text-yellow-400">{msg.sender_id}</span>
                <p>{msg.message}</p>
              </div>
            ))}
          </div>
        )}

        {view === 'store' && (
          <div>
            {products.map(p => (
              <div key={p.id} className="border p-2 mb-2">
                <h3>{p.name}</h3>
                <p>Rp {p.price}</p>
              </div>
            ))}
          </div>
        )}

        {view === 'events' && (
          <div>
            {events.map(e => (
              <div key={e.id} className="border p-2 mb-2">
                <h3>{e.title}</h3>
                <p>{e.location}</p>
              </div>
            ))}
          </div>
        )}

        {view === 'profile' && (
          <div>
            <p>Email: {user.email}</p>
            <p>Status: Riding</p>
          </div>
        )}
      </div>

      <div className="p-2 border-t border-gray-700 flex justify-around">
        <button onClick={() => setView('chat')}>Chat</button>
        <button onClick={() => setView('store')}>Store</button>
        <button onClick={() => setView('events')}>Event</button>
        <button onClick={() => setView('profile')}>Profile</button>
        <button onClick={sendSOS} className="text-red-500">SOS</button>
      </div>

      {view === 'chat' && (
        <div className="p-2 flex">
          <input value={text} onChange={e => setText(e.target.value)} className="flex-1 p-2 text-black" />
          <button onClick={sendMessage} className="bg-yellow-500 px-4 ml-2">Send</button>
        </div>
      )}
    </div>
  )
}
