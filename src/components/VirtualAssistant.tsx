import { Send, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatCurrentDateTimePt, type WeatherState } from '../hooks/useLocalWeather';
import {
  PORTAL_NAME,
  PORTAL_TAGLINE,
  type Article,
  type ArticleCategory,
  type PortalSettings,
} from '../types';

const ASSISTANT_NAME = 'Camila';
const ASSISTANT_PHOTO_URL = '/src/assets/images/assistant_camila_portrait_1798133790089.jpg';

interface AssistantAction {
  label: string;
  onClick?: () => void;
  href?: string;
}

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  actions?: AssistantAction[];
}

interface VirtualAssistantProps {
  articles: Article[];
  weather: WeatherState;
  settings: PortalSettings;
  onOpenArticle: (article: Article) => void;
  onSelectCategory: (category: ArticleCategory | 'Capa') => void;
  onOpenAdmin: () => void;
}

const QUICK_PROMPTS = [
  'Últimas notícias',
  'Clima e hora agora',
  'Contato e WhatsApp',
  'Como comentar',
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function buildWhatsAppHref(rawNumber: string): string | null {
  const digits = rawNumber.replace(/\D/g, '');
  if (digits.length < 8) return null;
  const full = digits.startsWith('55') || digits.length > 11 ? digits : `55${digits}`;
  return `https://wa.me/${full}`;
}

export function VirtualAssistant({
  articles,
  weather,
  settings,
  onOpenArticle,
  onSelectCategory,
  onOpenAdmin,
}: VirtualAssistantProps) {
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'assistant',
      text: `Olá! Eu sou a ${ASSISTANT_NAME}, assistente do ${PORTAL_NAME}. Posso ajudar você a encontrar notícias, consultar o clima e a hora da sua região, tirar dúvidas sobre comentários ou mostrar nossos canais de contato.`,
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(timer);
    }
  }, [open, messages]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const generateReply = (rawQuestion: string): Omit<ChatMessage, 'id' | 'sender'> => {
    const q = normalize(rawQuestion);

    // 1. Weather, date and time
    if (
      q.includes('clima') ||
      q.includes('tempo') ||
      q.includes('temperatura') ||
      q.includes('graus') ||
      q.includes('chuva') ||
      q.includes('previsao') ||
      q.includes('calor') ||
      q.includes('frio') ||
      q.includes('hora') ||
      q.includes('data') ||
      q.includes('dia e hoje')
    ) {
      const { formattedDate, formattedTime } = formatCurrentDateTimePt();
      const cityLabel = weather.region ? `${weather.city}, ${weather.region}` : weather.city;
      const tempText =
        weather.temperature !== null
          ? `${weather.temperature}°C (${weather.conditionLabel.toLowerCase()})`
          : 'indisponível no momento';
      const humidityText =
        weather.humidity !== null ? ` Umidade em ${weather.humidity}%.` : '';
      return {
        text: `Agora é ${formattedDate}, às ${formattedTime}. Em ${cityLabel}, a temperatura está em ${tempText}.${humidityText}`,
      };
    }

    // 2. Category queries
    const categoryKeywords: { category: ArticleCategory; terms: string[] }[] = [
      { category: 'Política', terms: ['politica', 'eleic', 'prefeit', 'camara', 'governo'] },
      { category: 'Cultura', terms: ['cultura', 'musica', 'festival', 'teatro', 'show', 'arte'] },
      { category: 'Esportes', terms: ['esporte', 'futebol', 'jogo', 'estadio', 'time'] },
      { category: 'Economia', terms: ['economia', 'negocio', 'energia', 'dinheiro', 'mercado'] },
      { category: 'Oportunidades', terms: ['oportunidade', 'vaga', 'emprego', 'concurso', 'edital'] },
      { category: 'Cidades', terms: ['cidade', 'ouro preto', 'mariana', 'itabirito', 'transito'] },
    ];

    for (const entry of categoryKeywords) {
      if (entry.terms.some((t) => q.includes(t))) {
        const matches = articles.filter((a) => a.category === entry.category).slice(0, 2);
        const actions: AssistantAction[] = [
          ...matches.map((art) => ({
            label: art.title.length > 44 ? `${art.title.slice(0, 44)}...` : art.title,
            onClick: () => {
              onOpenArticle(art);
              setOpen(false);
            },
          })),
          {
            label: `Ver editoria ${entry.category}`,
            onClick: () => {
              onSelectCategory(entry.category);
              setOpen(false);
            },
          },
        ];
        return {
          text:
            matches.length > 0
              ? `Encontrei ${matches.length === 1 ? 'uma reportagem recente' : 'reportagens recentes'} em ${entry.category}:`
              : `No momento ainda não há notícias publicadas em ${entry.category}, mas você pode abrir a editoria para acompanhar atualizações.`,
          actions,
        };
      }
    }

    // 3. Latest headlines / news
    if (
      q.includes('noticia') ||
      q.includes('ultim') ||
      q.includes('manchete') ||
      q.includes('destaque') ||
      q.includes('novidade') ||
      q.includes('ler')
    ) {
      const top = articles.slice(0, 3);
      return {
        text:
          top.length > 0
            ? 'Aqui estão as principais manchetes em destaque agora:'
            : 'Ainda não há reportagens publicadas na capa no momento.',
        actions: top.map((art) => ({
          label: art.title.length > 46 ? `${art.title.slice(0, 46)}...` : art.title,
          onClick: () => {
            onOpenArticle(art);
            setOpen(false);
          },
        })),
      };
    }

    // 4. Comments help
    if (q.includes('coment') || q.includes('opinar') || q.includes('opniao') || q.includes('opiniao')) {
      return {
        text: 'Para comentar em uma notícia, abra a reportagem desejada, role até "Comentários dos leitores" e entre rapidamente com sua conta Google verificada. Depois é só escrever sua mensagem e publicar.',
      };
    }

    // 5. Social sharing
    if (
      q.includes('compartilh') ||
      q.includes('enviar') ||
      q.includes('facebook') ||
      q.includes('twitter') ||
      q.includes('instagram') ||
      q.includes('linkedin') ||
      q.includes('telegram') ||
      q.includes('link')
    ) {
      return {
        text: 'Em todas as reportagens do Noticiáveis há botões diretos para compartilhar no WhatsApp, X, Facebook, LinkedIn, Telegram ou copiar o link com um clique.',
      };
    }

    // 6. Contact & WhatsApp
    if (
      q.includes('contato') ||
      q.includes('whatsapp') ||
      q.includes('zap') ||
      q.includes('telefone') ||
      q.includes('numero') ||
      q.includes('email') ||
      q.includes('e-mail') ||
      q.includes('pauta') ||
      q.includes('anunci') ||
      q.includes('redacao') ||
      q.includes('falar com')
    ) {
      const parts: string[] = [];
      const waHref = buildWhatsAppHref(settings.whatsappNumber);
      if (settings.whatsappNumber.trim()) {
        parts.push(`WhatsApp: ${settings.whatsappNumber.trim()}`);
      }
      if (settings.contactEmail.trim()) {
        parts.push(`E-mail: ${settings.contactEmail.trim()}`);
      }

      if (parts.length > 0) {
        return {
          text: `Você pode falar com a equipe do ${PORTAL_NAME} pelos nossos canais oficiais: ${parts.join(' · ')}.`,
          actions: waHref
            ? [
                {
                  label: 'Abrir WhatsApp',
                  href: waHref,
                },
              ]
            : undefined,
        };
      }

      return {
        text: 'O número de WhatsApp e o e-mail da redação ainda não foram preenchidos. O administrador pode informá-los em Painel Admin → Plantão & Edição para aparecerem automaticamente aqui e no rodapé.',
        actions: [
          {
            label: 'Abrir Área Admin',
            onClick: () => {
              onOpenAdmin();
              setOpen(false);
            },
          },
        ],
      };
    }

    // 7. Admin / publishing help
    if (
      q.includes('admin') ||
      q.includes('painel') ||
      q.includes('publicar') ||
      q.includes('postar') ||
      q.includes('editar') ||
      q.includes('login') ||
      q.includes('senha')
    ) {
      return {
        text: 'O acesso para publicar e gerenciar notícias fica no botão "Área Admin" no topo do site. Lá é possível adicionar reportagens, destacar na capa, configurar o plantão e moderar comentários.',
        actions: [
          {
            label: 'Ir para Área Admin',
            onClick: () => {
              onOpenAdmin();
              setOpen(false);
            },
          },
        ],
      };
    }

    // 8. Identity / About
    if (
      q.includes('quem e') ||
      q.includes('seu nome') ||
      q.includes('sobre') ||
      q.includes('noticiaveis') ||
      q.includes('camila') ||
      q.includes('ajuda')
    ) {
      return {
        text: `Eu sou a ${ASSISTANT_NAME}, assistente virtual do ${PORTAL_NAME}. Nosso propósito é claro: "${PORTAL_TAGLINE}". Posso mostrar notícias recentes, clima e hora local, como comentar ou nossos contatos.`,
      };
    }

    // 9. Greetings
    if (
      q === 'oi' ||
      q === 'ola' ||
      q.startsWith('oi ') ||
      q.startsWith('ola ') ||
      q.includes('bom dia') ||
      q.includes('boa tarde') ||
      q.includes('boa noite') ||
      q.includes('tudo bem')
    ) {
      return {
        text: `Olá! Tudo ótimo por aqui. Em que posso ajudar você hoje no ${PORTAL_NAME}?`,
      };
    }

    // 10. Thanks / Goodbye
    if (
      q.includes('obrigad') ||
      q.includes('valeu') ||
      q.includes('tchau') ||
      q.includes('ate mais')
    ) {
      return {
        text: `Por nada! Sempre que precisar de alguma informação no ${PORTAL_NAME}, é só me chamar.`,
      };
    }

    return {
      text: 'Desculpe, ainda respondo apenas perguntas simples do portal. Você pode me perguntar sobre as últimas notícias, clima e hora da sua região, editorias (Política, Cultura, Esportes, Economia, Oportunidades ou Cidades), comentários ou contato.',
    };
  };

  const sendMessage = (text: string) => {
    const clean = text.trim();
    if (!clean) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: clean,
    };

    const reply = generateReply(clean);
    const botMsg: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      sender: 'assistant',
      ...reply,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label={`Conversa com ${ASSISTANT_NAME}, assistente virtual`}
          className="w-[calc(100vw-2rem)] sm:w-[360px] max-h-[520px] flex flex-col bg-paper-surface border border-rule-strong shadow-xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-rule bg-paper">
            <div className="flex items-center gap-3 min-w-0">
              {!avatarFailed ? (
                <img
                  src={ASSISTANT_PHOTO_URL}
                  alt={ASSISTANT_NAME}
                  onError={() => setAvatarFailed(true)}
                  className="w-10 h-10 rounded-full object-cover object-top border border-rule shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-crimson text-white flex items-center justify-center font-editorial-display font-bold shrink-0">
                  C
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink leading-tight truncate">
                  {ASSISTANT_NAME}
                </p>
                <p className="text-[11px] text-ink-muted truncate">
                  Assistente · {PORTAL_NAME}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 text-ink-muted hover:text-ink transition-colors cursor-pointer shrink-0"
              aria-label="Fechar assistente"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-paper-surface">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-ink text-white'
                      : 'bg-paper-muted text-ink'
                  }`}
                >
                  {msg.text}
                </div>
                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 flex flex-col items-start gap-1.5 max-w-[90%]">
                    {msg.actions.map((act) =>
                      act.href ? (
                        <a
                          key={act.label}
                          href={act.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-left px-3 py-1.5 text-[11px] font-medium border border-rule bg-paper text-ink hover:border-crimson hover:text-crimson transition-colors"
                        >
                          {act.label}
                        </a>
                      ) : (
                        <button
                          key={act.label}
                          type="button"
                          onClick={act.onClick}
                          className="text-left px-3 py-1.5 text-[11px] font-medium border border-rule bg-paper text-ink hover:border-crimson hover:text-crimson transition-colors cursor-pointer"
                        >
                          {act.label}
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            ))}
            <div ref={scrollEndRef} />
          </div>

          {/* Quick prompts */}
          <div className="px-4 py-2 border-t border-rule bg-paper flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                className="px-2.5 py-1 text-[11px] font-medium border border-rule bg-paper-surface text-ink-secondary hover:border-ink hover:text-ink transition-colors cursor-pointer whitespace-nowrap"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 px-3 py-2.5 border-t border-rule bg-paper-surface"
          >
            <input
              ref={inputRef}
              type="text"
              maxLength={240}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Pergunte à ${ASSISTANT_NAME}...`}
              aria-label={`Enviar mensagem para ${ASSISTANT_NAME}`}
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-paper border border-rule text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="p-2 bg-crimson text-white hover:bg-crimson-hover disabled:opacity-40 transition-colors cursor-pointer shrink-0"
              aria-label="Enviar mensagem"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}

      {/* Launcher button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-ink text-white hover:bg-crimson shadow-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
        aria-expanded={open}
        aria-label={open ? `Fechar conversa com ${ASSISTANT_NAME}` : `Falar com ${ASSISTANT_NAME}, assistente virtual`}
      >
        {!avatarFailed ? (
          <img
            src={ASSISTANT_PHOTO_URL}
            alt={ASSISTANT_NAME}
            onError={() => setAvatarFailed(true)}
            className="w-10 h-10 rounded-full object-cover object-top border border-white/25 shrink-0"
          />
        ) : (
          <span className="w-10 h-10 rounded-full bg-crimson text-white flex items-center justify-center font-editorial-display font-bold shrink-0">
            C
          </span>
        )}
        <span className="text-left leading-tight whitespace-nowrap shrink-0">
          <span className="block text-xs font-semibold">{ASSISTANT_NAME}</span>
          <span className="block text-[10px] text-white/75">Assistente virtual</span>
        </span>
      </button>
    </div>
  );
}
