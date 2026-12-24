import type { Article } from '../types';

export const EDITORIAL_GALLERY = [
  {
    label: 'Ouro Preto — Panorama Histórico',
    url: '/src/assets/images/hero_ouro_preto_1798133041187.jpg',
    caption: 'Centro histórico de Ouro Preto e serras dos Inconfidentes ao amanhecer.',
  },
  {
    label: 'Belo Horizonte — Política & Governo',
    url: '/src/assets/images/news_politica_mg_1798133046382.jpg',
    caption: 'Praça cívica em Belo Horizonte no fim da tarde durante agenda estadual.',
  },
  {
    label: 'Cultura — Festival na Praça',
    url: '/src/assets/images/news_cultura_festival_1798133042650.jpg',
    caption: 'Apresentação musical gratuita reúne público no centro histórico mineiro.',
  },
  {
    label: 'Esportes — Futebol Mineiro',
    url: '/src/assets/images/news_esportes_futebol_1798133043427.jpg',
    caption: 'Noite de clássico no futebol mineiro sob os refletores do estádio.',
  },
  {
    label: 'Economia — Energia & Minas Gerais',
    url: '/src/assets/images/news_economia_mineracao_1798133042594.jpg',
    caption: 'Expansão de parques solares e projetos sustentáveis na região central de Minas.',
  },
  {
    label: 'Cidades — Cotidiano em Mariana',
    url: '/src/assets/images/news_cidades_mariana_1798133043188.jpg',
    caption: 'Manhã tranquila em largo histórico de Minas Gerais com comércio local aberto.',
  },
] as const;

const now = Date.now();
const hour = 3600 * 1000;

export const INITIAL_EDITORIAL_ARTICLES: Article[] = [
  {
    id: 'ouro-preto-plano-preservacao-patrimonio',
    title: 'Ouro Preto anuncia nova etapa de restauração do patrimônio histórico e mobilidade no centro',
    subtitle:
      'Projeto integra requalificação de vias de pedra, drenagem urbana e roteiros culturais para ampliar o turismo sustentável na Região dos Inconfidentes.',
    content: `A cidade de Ouro Preto deu início nesta semana a uma nova frente de obras voltadas à preservação do conjunto arquitetônico colonial e à melhoria da circulação de moradores e visitantes nas áreas centrais. O pacote de ações foi estruturado em parceria com órgãos de patrimônio histórico e instituições técnicas da região.

Segundo o cronograma apresentado, a primeira etapa contempla intervenções de drenagem preventiva, revisão da fiação subterrânea em trechos tombados e recuperação do calçamento tradicional de pedra-ferro em ruas de grande fluxo turístico e estudantil.

## Impacto no turismo e na economia local

Comerciantes, guias turísticos e moradores dos bairros próximos ao centro destacam que a modernização da infraestrutura fortalece a permanência de visitantes ao longo de todo o ano, reduzindo a dependência de feriados prolongados.

> "Cuidar do nosso patrimônio é garantir que a história de Minas Gerais continue viva para as próximas gerações, sem abrir mão da qualidade de vida de quem mora aqui."

Além das obras físicas, a iniciativa prevê sinalização bilíngue atualizada, acessibilidade aprimorada em pontos de interesse cultural e integração com o calendário de eventos da Universidade Federal de Ouro Preto (UFOP) e de distritos como Lavras Novas.

## Próximos passos

As intervenções serão acompanhadas por comitês técnicos abertos à participação comunitária, com relatórios mensais de execução e horários planejados para minimizar impactos no trânsito local.`,
    category: 'Cidades',
    city: 'Ouro Preto',
    imageUrl: '/src/assets/images/hero_ouro_preto_1798133041187.jpg',
    imageCaption: 'Vista panorâmica das igrejas barrocas e montanhas de Ouro Preto ao amanhecer.',
    authorName: 'Redação Noticiáveis',
    authorUid: 'redacao-noticiaveis',
    featured: true,
    published: true,
    readTimeMinutes: 4,
    viewsCount: 1840,
    createdAtMs: now - 1 * hour,
    updatedAtMs: now - 1 * hour,
    isPreview: true,
  },
  {
    id: 'assembleia-mg-debate-orcamento-regional',
    title: 'Minas Gerais debate diretrizes de investimento para rodovias, saúde e educação na região central',
    subtitle:
      'Audiências públicas em Belo Horizonte reúnem prefeitos e lideranças de Ouro Preto, Mariana, Itabirito e Conselheiro Lafaiete.',
    content: `Prefeitos, vereadores e representantes da sociedade civil da Região Central de Minas Gerais participaram nesta semana de rodada de debates em Belo Horizonte para definir prioridades orçamentárias para o próximo exercício.

Entre os pontos mais discutidos estão a manutenção de corredores rodoviários que conectam os municípios produtores, a ampliação de leitos regionais de atendimento hospitalar e o repasse contínuo para o transporte escolar intermunicipal.

## Articulação intermunicipal

Lideranças locais defenderam a atuação conjunta dos municípios por meio de consórcios regionais, ampliando a capacidade técnica para captação de recursos estaduais e federais.

> "Quando as cidades da região constroem uma pauta única e bem fundamentada, os projetos ganham velocidade e atendem melhor quem realmente precisa."

A comissão responsável anunciou que consolidará as contribuições técnicas até o final do mês, encaminhando o relatório final para análise do plenário e das secretarias competentes.`,
    category: 'Política',
    city: 'Belo Horizonte',
    imageUrl: '/src/assets/images/news_politica_mg_1798133046382.jpg',
    imageCaption: 'Praça cívica em Belo Horizonte no fim da tarde durante agenda estadual.',
    authorName: 'Equipe Noticiáveis',
    authorUid: 'redacao-noticiaveis',
    featured: false,
    published: true,
    readTimeMinutes: 3,
    viewsCount: 1290,
    createdAtMs: now - 3 * hour,
    updatedAtMs: now - 3 * hour,
    isPreview: true,
  },
  {
    id: 'festival-musica-artes-inconfidentes',
    title: 'Temporada cultural ilumina praças históricas com música instrumental, teatro e gastronomia mineira',
    subtitle:
      'Programação gratuita reúne artistas regionais e convidados nacionais em apresentações ao ar livre durante todo o fim de semana.',
    content: `O calendário cultural da Região dos Inconfidentes ganha novo impulso com a abertura de uma série de apresentações gratuitas em praças, teatros e centros culturais de Minas Gerais. O público terá acesso a concertos acústicos, oficinas de artes plásticas, cortejos tradicionais e feira de produtores locais.

A curadoria priorizou o diálogo entre raízes mineiras — como a viola caipira e o repertório de bandas centenárias — e linguagens contemporâneas da música instrumental e do teatro de rua.

## Agenda para todas as idades

Durante o dia, escolas e famílias poderão participar de atividades educativas voltadas à memória e à fotografia documental. Ao anoitecer, os palcos ao ar livre recebem grupos autorais com iluminação especial que valoriza as fachadas coloniais.

A organização recomenda chegar com antecedência para os espetáculos noturnos e utilizar os pontos de apoio distribuídos pelo centro histórico.`,
    category: 'Cultura',
    city: 'Ouro Preto',
    imageUrl: '/src/assets/images/news_cultura_festival_1798133042650.jpg',
    imageCaption: 'Público acompanha apresentação musical gratuita em praça colonial de Minas Gerais.',
    authorName: 'Equipe Noticiáveis',
    authorUid: 'redacao-noticiaveis',
    featured: false,
    published: true,
    readTimeMinutes: 3,
    viewsCount: 980,
    createdAtMs: now - 5 * hour,
    updatedAtMs: now - 5 * hour,
    isPreview: true,
  },
  {
    id: 'futebol-mineiro-rodada-decisiva',
    title: 'Futebol mineiro vive semana decisiva com preparação intensa e expectativa de casa cheia em BH',
    subtitle:
      'Clubes da capital ajustam estratégias táticas para confrontos determinantes no cenário nacional e torneios estaduais.',
    content: `Os clubes mineiros entram em campo nos próximos dias diante de arquibancadas lotadas na capital e forte mobilização de torcedores vindos do interior do estado. As comissões técnicas intensificaram os trabalhos físicos e ajustes de bola parada ao longo da semana.

A expectativa das diretorias aponta para grande presença de público, reforçada por caravanas organizadas em cidades como Ouro Preto, Mariana, Itabirito e Ouro Branco.

## Atenção aos detalhes

Com sequências curtas entre partidas decisivas, a gestão de elenco e a recuperação muscular tornaram-se prioridades absolutas no departamento médico. Jovens atletas das categorias de base também vêm ganhando minutos importantes no time principal.`,
    category: 'Esportes',
    city: 'Belo Horizonte',
    imageUrl: '/src/assets/images/news_esportes_futebol_1798133043427.jpg',
    imageCaption: 'Estádio lotado em noite de clássico sob os refletores em Minas Gerais.',
    authorName: 'Redação Noticiáveis',
    authorUid: 'redacao-noticiaveis',
    featured: false,
    published: true,
    readTimeMinutes: 2,
    viewsCount: 1510,
    createdAtMs: now - 8 * hour,
    updatedAtMs: now - 8 * hour,
    isPreview: true,
  },
  {
    id: 'energia-solar-diversificacao-economica-mg',
    title: 'Novos investimentos em energia limpa e infraestrutura abrem frentes de emprego na região central',
    subtitle:
      'Projetos fotovoltaicos e modernização industrial impulsionam a diversificação econômica e demandam profissionais qualificados em Minas.',
    content: `A diversificação econômica da região central mineira avança com a instalação de novos projetos voltados à energia renovável, logística integrada e inovação aplicada ao setor produtivo. Empresas locais e investidores destacam o potencial geográfico e o bom nível de irradiação solar do estado.

Além da redução da pegada ambiental, os empreendimentos movimentam cadeias de serviços que vão da engenharia civil à manutenção eletromecânica, beneficiando micro e pequenas empresas sediadas nos municípios vizinhos.

## Oportunidades e capacitação

Instituições de ensino técnico e universidades públicas já articulam cursos de curta duração voltados à instalação de sistemas fotovoltaicos, automação e segurança operacional, preparando moradores locais para as novas vagas previstas para os próximos meses.`,
    category: 'Economia',
    city: 'Itabirito',
    imageUrl: '/src/assets/images/news_economia_mineracao_1798133042594.jpg',
    imageCaption: 'Usina solar e acompanhamento técnico nas montanhas da região central mineira.',
    authorName: 'Equipe Noticiáveis',
    authorUid: 'redacao-noticiaveis',
    featured: false,
    published: true,
    readTimeMinutes: 4,
    viewsCount: 1120,
    createdAtMs: now - 11 * hour,
    updatedAtMs: now - 11 * hour,
    isPreview: true,
  },
  {
    id: 'mariana-comercio-local-e-servicos',
    title: 'Mariana amplia iniciativas de apoio ao comércio local e fortalece roteiros de convivência nos largos históricos',
    subtitle:
      'Ações de zeladoria, iluminação moderna e feiras criativas atraem moradores e estimulam o empreendedorismo de bairro.',
    content: `Em Mariana, o cotidiano dos largos e praças históricas vem passando por uma agenda contínua de valorização voltada ao comércio tradicional, aos artesãos e aos cafés familiares que fazem parte da identidade da cidade.

Programações periódicas de economia criativa, combinadas com reforço na iluminação pública e na manutenção das calçadas, têm contribuído para ampliar a circulação de famílias e visitantes tanto nos dias úteis quanto nos fins de semana.

## Vagas e editais abertos

Quem busca recolocação profissional ou capacitação também encontra editais abertos na região para funções técnicas, atendimento comercial, logística e serviço público municipal. O Noticiáveis acompanha e atualiza semanalmente as principais oportunidades em toda a região.`,
    category: 'Oportunidades',
    city: 'Mariana',
    imageUrl: '/src/assets/images/news_cidades_mariana_1798133043188.jpg',
    imageCaption: 'Manhã de sol em praça histórica com movimento tranquilo no comércio de Mariana.',
    authorName: 'Redação Noticiáveis',
    authorUid: 'redacao-noticiaveis',
    featured: false,
    published: true,
    readTimeMinutes: 3,
    viewsCount: 870,
    createdAtMs: now - 14 * hour,
    updatedAtMs: now - 14 * hour,
    isPreview: true,
  },
];
