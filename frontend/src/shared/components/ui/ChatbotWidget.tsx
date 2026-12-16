import { useState, useRef, useEffect } from 'react'
import { X, Send, MessageSquare, User, Loader2, Mic, MicOff, Copy, Check } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@shared/lib/utils'
import { useMobileKeyboardOpen } from '@shared/hooks/useMobileKeyboardOpen'
import api from '@shared/lib/api'
import { formatSafeRichText } from '@shared/lib/htmlSafe'
import { useAuthStore } from '@stores/authStore'
import { KhatamStar, ZelligeFrieze } from '../layout/FassiZelligeMotifs'

interface Message {
  id: number
  role: 'user' | 'assistant'
  content: string
}

const QUICK_QUESTIONS = [
  'Attestation de scolarité',
  'Mes notes d’examens',
  'Plannings & Convocations',
  'Stage PFE & Inscription',
  'Justifier une absence',
]

export default function ChatbotWidget() {
  const { user, activeRole } = useAuthStore()
  const [isOpen, setIsOpen] = useState(false)
  const keyboardOpen = useMobileKeyboardOpen()
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: 'assistant',
      content:
        'Bonjour. Je suis le service d’**assistance numérique de l’ENCG Fès**.\n\nPosez une question sur votre scolarité, vos emplois du temps, vos attestations ou vos démarches administratives.',
    },
  ])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [counter, setCounter] = useState(1)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isTyping, isOpen])

  const toggleVoiceInput = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      toast.error("La reconnaissance vocale n'est pas supportée par votre navigateur.")
      return
    }

    if (isListening) {
      setIsListening(false)
      return
    }

    try {
      const recognition = new SpeechRecognition()
      recognition.lang = 'fr-FR'
      recognition.continuous = false
      recognition.interimResults = false

      recognition.onstart = () => {
        setIsListening(true)
        toast.info('Écoute vocale active…')
      }

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript
        setInput(transcript)
        setIsListening(false)
        toast.success(`Dictée reçue : "${transcript}"`)
      }

      recognition.onerror = () => {
        setIsListening(false)
        toast.error('Erreur lors de la reconnaissance vocale.')
      }

      recognition.onend = () => {
        setIsListening(false)
      }

      recognition.start()
    } catch {
      setIsListening(false)
      toast.error("Erreur d'activation du microphone.")
    }
  }

  const sendMessage = async (text?: string) => {
    const msg = (text ?? input).trim()
    if (!msg || isTyping) return

    setMessages((prev) => [...prev, { id: counter, role: 'user', content: msg }])
    setCounter((n) => n + 1)
    setInput('')
    setIsTyping(true)

    try {
      const resolvedRole = activeRole || user?.roles?.[0] || 'student'
      const res = await api.post('/chatbot/message', { message: msg, role: resolvedRole })
      const reply =
        res.data?.reply ??
        res.data?.message ??
        'Pour toute assistance administrative, contactez la scolarité à **scolarite@encg-fes.ma**.'
      setMessages((prev) => [...prev, { id: counter + 1, role: 'assistant', content: reply }])
      setCounter((n) => n + 2)
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: counter + 1,
          role: 'assistant',
          content:
            "Service temporairement indisponible. Vous pouvez contacter le service de la scolarité de l'ENCG Fès : **scolarite@encg-fes.ma**",
        },
      ])
      setCounter((n) => n + 2)
    } finally {
      setIsTyping(false)
    }
  }

  const copyMessage = (id: number, text: string) => {
    navigator.clipboard.writeText(text.replace(/<[^>]*>?/gm, ''))
    setCopiedId(id)
    toast.success('Texte copié.')
    setTimeout(() => setCopiedId(null), 2000)
  }

  const renderContent = (content: string) => formatSafeRichText(content)

  if (!isOpen && keyboardOpen) return null

  return (
    <>
      {/* Restrained Institutional Assistance Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'fixed bottom-[calc(5.15rem+env(safe-area-inset-bottom))] end-3 lg:bottom-6 lg:end-6 z-40 h-11 w-11 lg:h-12 lg:w-12 rounded-2xl shadow-lg flex items-center justify-center transition-all cursor-pointer border',
          isOpen
            ? 'bg-card text-foreground border-border hover:bg-muted'
            : 'bg-[#0B1F3F] hover:bg-[#133A72] text-white border-[#DFA642]/45'
        )}
        aria-label="Assistant IA ENCG"
        title="Assistance numérique ENCG Fès"
      >
        {isOpen ? (
          <X className="w-5 h-5" />
        ) : (
          <MessageSquare className="w-5 h-5 text-[#DFA642]" />
        )}
      </button>

      {/* Institutional Assistance Panel */}
      {isOpen && (
        <div className="fixed bottom-[calc(8.75rem+env(safe-area-inset-bottom))] end-3 lg:bottom-20 lg:end-6 z-50 h-[560px] max-h-[calc(100dvh-10rem-env(safe-area-inset-bottom))] lg:max-h-[calc(100dvh-7rem)] w-96 max-w-[calc(100vw-1.5rem)] bg-card rounded-xl shadow-lg border border-border flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-200">
          <ZelligeFrieze height={5} />

          {/* Header Banner */}
          <div className="erp-page-banner !rounded-none !border-t-0 !border-b border-white/15 px-4 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <KhatamStar className="w-4 h-4 text-[#DFA642]" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-white text-sm leading-tight truncate">
                  Assistance ENCG Fès
                </h3>
                <p className="text-blue-100/80 text-[11px] truncate">
                  Aide scolarité & démarches
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Fermer l’assistance"
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages Body */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3.5 zellige-canvas">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex gap-2.5 items-start group',
                  msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                )}
              >
                <div
                  className={cn(
                    'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5',
                    msg.role === 'assistant'
                      ? 'bg-[#0B1F3F] text-[#DFA642] border border-white/15'
                      : 'bg-primary text-primary-foreground'
                  )}
                >
                  {msg.role === 'assistant' ? (
                    <KhatamStar className="w-3.5 h-3.5" />
                  ) : (
                    <User className="w-3.5 h-3.5" />
                  )}
                </div>

                <div className="relative max-w-[82%]">
                  <div
                    className={cn(
                      'px-3.5 py-2.5 rounded-xl text-xs leading-relaxed shadow-xs',
                      msg.role === 'assistant'
                        ? 'bg-card text-card-foreground border border-border'
                        : 'bg-primary text-primary-foreground'
                    )}
                    dangerouslySetInnerHTML={{ __html: renderContent(msg.content) }}
                  />

                  {msg.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => copyMessage(msg.id, msg.content)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity mt-1 text-[10px] font-semibold text-muted-foreground hover:text-primary flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedId === msg.id ? 'Copié' : 'Copier'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex gap-2.5 items-center">
                <div className="w-7 h-7 rounded-lg bg-[#0B1F3F] text-[#DFA642] flex items-center justify-center shrink-0">
                  <KhatamStar className="w-3.5 h-3.5" />
                </div>
                <div className="bg-card px-3.5 py-2.5 rounded-xl border border-border text-xs text-muted-foreground flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                  <span>Recherche en cours…</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick Topic Suggestions */}
          <div className="px-3 py-2 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-card border-t border-border">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                disabled={isTyping}
                className="px-2.5 py-1 bg-muted hover:bg-primary/10 text-foreground hover:text-primary rounded-md text-[11px] font-medium border border-border transition-colors shrink-0 cursor-pointer disabled:opacity-40"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <div className="p-3 bg-card border-t border-border flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleVoiceInput}
              title="Dictée vocale"
              aria-label="Dictée vocale"
              className={cn(
                'w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors shrink-0 border',
                isListening
                  ? 'bg-destructive text-destructive-foreground border-destructive'
                  : 'bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary border-border'
              )}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
              placeholder={isListening ? 'Écoute en cours…' : 'Posez votre question…'}
              disabled={isTyping}
              className="flex-1 px-3.5 py-2 bg-muted/60 border border-border rounded-lg text-xs outline-none focus:ring-2 focus:ring-ring text-foreground disabled:opacity-60"
            />

            <button
              type="button"
              onClick={() => sendMessage()}
              disabled={!input.trim() || isTyping}
              aria-label="Envoyer"
              className="w-9 h-9 bg-primary hover:bg-secondary text-primary-foreground rounded-lg flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 shrink-0"
            >
              {isTyping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
