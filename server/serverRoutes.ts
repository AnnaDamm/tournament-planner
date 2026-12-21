import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  isAllowedMasterHost,
  parsePathname,
  serveStaticFile,
  writeJson,
  type PageRenderer,
  type Role,
} from './serverHttp.js'
import type { OrganiserEndpoints } from './serverOrganiser.js'
import type { PlayerEndpoints } from './serverPlayer.js'
import type { Publication } from './serverPublication.js'

type Exchange = {
  request: IncomingMessage
  response: ServerResponse
  role: Role
  /** The captured parts of the route's path. */
  params: string[]
}

type Route = {
  method: 'GET' | 'POST' | 'DELETE'
  path: RegExp
  /** The only listener that offers the route; unset means both. */
  listener?: Role
  handle: (exchange: Exchange) => void | Promise<void>
}

export type RouterOptions = {
  publication: Publication
  organiser: OrganiserEndpoints
  player: PlayerEndpoints
  renderPage: PageRenderer
  distDirectory: string
  /** The Host headers the player endpoints answer to. */
  playerHosts: Set<string>
}

const createRoutes = ({ publication, organiser, player }: RouterOptions): Route[] => [
  {
    method: 'GET',
    path: /^\/api\/events$/,
    handle: ({ response }) => publication.connectViewer(response),
  },
  {
    method: 'POST',
    path: /^\/api\/snapshot$/,
    handle: ({ request, response, role }) => organiser.uploadSnapshot(request, response, role),
  },
  {
    method: 'GET',
    path: /^\/api\/master-config$/,
    listener: 'master',
    handle: ({ response }) => organiser.masterConfig(response),
  },
  {
    method: 'POST',
    path: /^\/api\/master\/pairing-codes$/,
    listener: 'master',
    handle: ({ request, response }) => organiser.createPairingCode(request, response),
  },
  {
    method: 'POST',
    path: /^\/api\/master\/pairing-codes\/cancel$/,
    listener: 'master',
    handle: ({ request, response }) => organiser.cancelPairingCode(request, response),
  },
  {
    method: 'GET',
    path: /^\/api\/master\/events$/,
    listener: 'master',
    handle: ({ request, response }) => organiser.events(request, response),
  },
  {
    method: 'POST',
    path: /^\/api\/master\/events\/ack$/,
    listener: 'master',
    handle: ({ request, response }) => organiser.acknowledgeEvents(request, response),
  },
  {
    method: 'GET',
    path: /^\/api\/master\/presence$/,
    listener: 'master',
    handle: ({ request, response }) => organiser.presence(request, response),
  },
  {
    method: 'POST',
    path: /^\/api\/master\/signups\/answer$/,
    listener: 'master',
    handle: ({ request, response }) => organiser.answerSignup(request, response),
  },
  {
    method: 'POST',
    path: /^\/api\/player\/pair$/,
    listener: 'viewer',
    handle: ({ request, response }) => player.pair(request, response),
  },
  {
    method: 'GET',
    path: /^\/api\/player\/signup$/,
    listener: 'viewer',
    handle: ({ response }) => player.signupInfo(response),
  },
  {
    method: 'POST',
    path: /^\/api\/player\/signups$/,
    listener: 'viewer',
    handle: ({ request, response }) => player.signup(request, response),
  },
  {
    method: 'GET',
    path: /^\/api\/player\/signups\/([\w-]{1,100})$/,
    listener: 'viewer',
    handle: ({ response, params }) => player.signupStatus(response, params[0]),
  },
  {
    method: 'GET',
    path: /^\/api\/player\/events$/,
    listener: 'viewer',
    handle: ({ request, response }) => player.events(request, response),
  },
  {
    method: 'POST',
    path: /^\/api\/player\/reports$/,
    listener: 'viewer',
    handle: ({ request, response }) => player.report(request, response),
  },
  {
    method: 'POST',
    path: /^\/api\/player\/messages\/([\w-]{1,100})\/(read|delivered)$/,
    listener: 'viewer',
    handle: ({ request, response, params }) => {
      const [messageId, kind] = params
      const receipt = { messageId, kind: kind as 'delivered' | 'read' }
      return player.messageReceipt(request, response, receipt)
    },
  },
  {
    method: 'DELETE',
    path: /^\/api\/player\/device$/,
    listener: 'viewer',
    handle: ({ request, response }) => player.unpair(request, response),
  },
]

/** The Host header in its canonical form, or null when it is missing or malformed. */
export const canonicalHost = (host: string | undefined) => {
  try {
    return host ? new URL(`http://${host}`).host : null
  } catch {
    return null
  }
}

export const createRequestHandler = (options: RouterOptions) => {
  const { renderPage, distDirectory, playerHosts } = options
  const routes = createRoutes(options)

  const handlePage = async (response: ServerResponse, pathname: string, role: Role) => {
    const isAsset = pathname !== '/' && pathname !== '/index.html'
    if (isAsset && (await serveStaticFile(distDirectory, response, pathname))) {
      return
    }

    const page = renderPage(role)
    response.writeHead(200, {
      'cache-control': 'no-store',
      'content-security-policy': page.contentSecurityPolicy,
      'content-type': 'text/html; charset=utf-8',
    })
    response.end(page.html)
  }

  // Defence against DNS rebinding. This validates the Host header; it never decides the role.
  const isMisdirected = (request: IncomingMessage, pathname: string, role: Role) => {
    if (role === 'master') {
      return !isAllowedMasterHost(request.headers.host)
    }
    if (!pathname.startsWith('/api/player/')) {
      return false
    }
    const host = canonicalHost(request.headers.host)
    return host === null || !playerHosts.has(host)
  }

  // The role is decided by the listener that accepted the connection, never by request headers.
  return async (request: IncomingMessage, response: ServerResponse, role: Role) => {
    const pathname = parsePathname(request)
    if (pathname === null) {
      writeJson(response, 400, { error: 'Bad request' })
      return
    }

    if (isMisdirected(request, pathname, role)) {
      writeJson(response, 421, { error: 'Misdirected request' })
      return
    }

    const route = routes.find(
      (candidate) => candidate.method === request.method && candidate.path.test(pathname),
    )
    if (route) {
      if (route.listener && route.listener !== role) {
        writeJson(response, 404, { error: 'Not found' })
        return
      }
      const params = route.path.exec(pathname)?.slice(1) ?? []
      await route.handle({ request, response, role, params })
      return
    }

    if (request.method !== 'GET') {
      writeJson(response, 405, { error: 'Method not allowed' })
      return
    }

    await handlePage(response, pathname, role)
  }
}
