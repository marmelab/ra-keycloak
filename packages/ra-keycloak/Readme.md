# ra-keycloak

An auth provider for [react-admin](https://github.com/marmelab/react-admin) which handles authentication via a [Keycloak](https://www.keycloak.org/guides) server.

This package provides:

-   A `keycloakAuthProvider` for react-admin
-   A helper `httpClient` which adds headers needed by Keycloak in all requests.
-   A `<LoginPage>` component

This package uses [keycloak-js](https://www.npmjs.com/package/keycloak-js) to handle the Keycloak authentication.

## Installation

```sh
yarn add ra-keycloak
# or
npm install --save ra-keycloak
```

## Usage

```jsx
// in src/index.tsx
import * as React from 'react';
import * as ReactDOM from 'react-dom/client';
import { App } from './App';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';

const container = document.getElementById('root');
const root = ReactDOM.createRoot(container);
const router = createBrowserRouter([{ path: '*', element: <App /> }]);

root.render(
    <React.StrictMode>
        <RouterProvider router={router} />
    </React.StrictMode>
);

// in src/App.tsx
import * as React from 'react';
import { Admin, Resource } from 'react-admin';
import simpleRestProvider from 'ra-data-simple-rest';
import Keycloak, {
    KeycloakConfig,
    KeycloakTokenParsed,
    KeycloakInitOptions,
} from 'keycloak-js';
import { keycloakAuthProvider, httpClient, LoginPage } from 'ra-keycloak';
import posts from './posts';
import users from './users';

const config: KeycloakConfig = {
    url: '$KEYCLOAK_URL',
    realm: '$KEYCLOAK_REALM',
    clientId: '$KEYCLOAK_CLIENT_ID',
};

// here you can set options for the keycloak client
const initOptions: KeycloakInitOptions = {
    // Don't set onLoad ('check-sso' or 'login-required'), see "Configuring the Keycloak Client" below.
    // Required when using react-router HashRouter (or createHashRouter)
    // responseMode: 'query'
};

// here you can implement the permission mapping logic for react-admin
const getPermissions = (decoded: KeycloakTokenParsed) => {
    const roles = decoded?.realm_access?.roles;
    if (!roles) {
        return false;
    }
    if (roles.includes('admin')) return 'admin';
    if (roles.includes('user')) return 'user';
    return false;
};

const keycloakClient = new Keycloak(config);
const authProvider = keycloakAuthProvider(keycloakClient, {
    initOptions,
    onPermissions: getPermissions,
});
const dataProvider = simpleRestProvider(
    '$API_URL',
    httpClient(keycloakClient)
);

export const App = () => {
    return (
        <Admin
            authProvider={authProvider}
            dataProvider={dataProvider}
            loginPage={LoginPage}
        >
            {permissions => (
                <>
                    <Resource name="posts" {...posts} />
                    {permissions === 'admin' ? (
                        <Resource name="users" {...users} />
                    ) : null}
                </>
            )}
        </Admin>
    );
};
```

## Configuring the Keycloak Client

Register your application in Keycloak as a public OpenID Connect client, with **exact** URIs:

| Client setting                  | Value                                     |
| ------------------------------- | ----------------------------------------- |
| Valid redirect URIs             | `https://admin.example.com/auth-callback` |
| Valid post logout redirect URIs | `https://admin.example.com/login`         |
| Web origins                     | `+`                                       |

These are the URIs `keycloakAuthProvider` sends to Keycloak. Change them accordingly if you set its `loginRedirectUri` or `logoutRedirectUri` options.

Don't use wildcards such as `https://admin.example.com/*`, nor a `*` web origin: Keycloak recommends exact redirect URIs, and several Keycloak vulnerabilities only affect clients with wildcard redirect URIs ([CVE-2026-3872](https://nvd.nist.gov/vuln/detail/CVE-2026-3872), [CVE-2026-7504](https://nvd.nist.gov/vuln/detail/CVE-2026-7504), [CVE-2026-9689](https://nvd.nist.gov/vuln/detail/CVE-2026-9689), [CVE-2026-9800](https://nvd.nist.gov/vuln/detail/CVE-2026-9800)). These vulnerabilities are fixed in the Keycloak server, so keep it up to date as well.

That's also why you shouldn't set the `onLoad` Keycloak init option: both `check-sso` and `login-required` make Keycloak redirect back to the current page, which only works with a wildcard redirect URI. You don't need it anyway: when users reload the page, react-admin sends them to the `<LoginPage>`, which reuses their Keycloak session and brings them back to the page they were on.

## `keycloakAuthProvider` Parameters

A function that returns an `authProvider`. It requires a Keycloak client as its first parameter.

```tsx
// in src/dataProvider.ts
import { keycloakAuthProvider } from 'ra-keycloak';
import { keycloakClient } from './keycloakClient';

export const authProvider = keycloakAuthProvider(
    keycloakClient,
    {
        initOptions: { checkLoginIframe: false },
    }
);
```

It also accept a second parameter with the following options:

| Option                  | Required | Type     | Description |
|-------------------------|----------|----------|-------------|
| `authenticationTimeout` |          | Number   | The time to wait in milliseconds for Keycloak to detect authenticated users. Defaults to 2 seconds. |
| `initOptions`           |          | Object   | The options to pass to the Keycloak `init` function (See https://www.keycloak.org/securing-apps/javascript-adapter#_methods)  |
| `loginRedirectUri`      |          | String   | The URI to which to redirect users after login |
| `logoutRedirectUri`     |          | String   | The URI to which to redirect users after logout |
| `onPermissions`         |          | Function | A function used to transform the permissions fetched from Keycloak into a permissions object in the form of what your react-admin app expects |

**Tip**: This function will take care of initializing the Keycloak client if not already done.

## `httpClient`

An Http client you can pass to many React-Admin data providers that will add the Keycloak authentication token to the requests headers. It requires a Keycloak client as its first parameter.

```tsx
// in src/dataProvider.ts
import { httpClient } from 'ra-keycloak';
import simpleRestProvider from 'ra-data-simple-rest';
import { keycloakClient } from './keycloakClient';

export const dataProvider = simpleRestProvider(
    '$API_URL',
    httpClient(keycloakClient)
);
```

## `<LoginPage>`

A custom React-Admin login page that call the Keycloak `login` method and automatically set the redirect URI to [the `/auth-callback` route](https://marmelab.com/react-admin/Authentication.html#using-external-authentication-providers).

```tsx
// in src/Admin.tsx
import * as React from 'react';
import { Admin } from 'react-admin';
import { LoginPage } from 'ra-keycloak';

export const App = () => {
    return (
        <Admin
            authProvider={authProvider}
            dataProvider={dataProvider}
            // Make sure you use the LoginPage provided by ra-keycloak
            loginPage={LoginPage}
        >
            {/* ... */}
        </Admin>
    );
};
```

## Using ra-keycloak with the HashRouter

If for some reason you can't use [`createBrowserRouter`](https://reactrouter.com/en/main/routers/create-browser-router) nor [`BrowserRouter`](https://reactrouter.com/en/main/router-components/browser-router), you'll have to set the `responseMode` Keycloak init option to `"query"`, the `keycloakAuthProvider.loginRedirectUri` to `/#/auth-callback` and the `keycloakAuthProvider.logoutRedirectUri` to `/`:

```tsx
const keycloakClient = new Keycloak({
    url: '$KEYCLOAK_URL',
    realm: '$KEYCLOAK_REALM',
    clientId: '$KEYCLOAK_CLIENT_ID',
});
const authProvider = keycloakAuthProvider(keycloakClient, {
    initOptions: {
        responseMode: 'query',
    },
    loginRedirectUri: `/#/auth-callback`,
    logoutRedirectUri: `/`,
    onPermissions: getPermissions,
});
```

This is because Keycloak passes its parameters for authentication in the URL hash fragment by default and it's not compatible with [createHashRouter](https://reactrouter.com/en/main/routers/create-hash-router) nor [`<HashRouter>`](https://reactrouter.com/en/main/router-components/hash-router).

In the Keycloak client, set both the valid redirect URIs and the valid post logout redirect URIs to `https://admin.example.com/`. Keycloak doesn't accept redirect URIs with a hash fragment: `keycloak-js` removes the `#/auth-callback` fragment from the redirect URI it sends, and restores it after login.

## Demo

You can find a working demo, along with the source code, in this project's repository: https://github.com/marmelab/ra-keycloak

## License

This auth provider is licensed under the MIT License and sponsored by [marmelab](https://marmelab.com).
