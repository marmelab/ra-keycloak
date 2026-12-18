import { keycloakAuthProvider } from './authProvider';

describe('keycloakAuthProvider', () => {
    describe('logout', () => {
        it('should keep the Keycloak session when the user is not authenticated', async () => {
            const keycloakClient = {
                didInitialize: true,
                authenticated: false,
                logout: jest.fn(),
            };

            await keycloakAuthProvider(keycloakClient as any).logout({});

            expect(keycloakClient.logout).not.toHaveBeenCalled();
        });

        it('should end the Keycloak session when the user is authenticated', async () => {
            const keycloakClient = {
                didInitialize: true,
                authenticated: true,
                logout: jest.fn(),
            };

            const result = await keycloakAuthProvider(
                keycloakClient as any
            ).logout({});

            expect(keycloakClient.logout).toHaveBeenCalledWith({
                redirectUri: 'http://localhost/login',
            });
            expect(result).toBe(false);
        });
    });
});
