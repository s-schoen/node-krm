# Authentication

API Endpoints can be protected from public access by specifying one or more authentication strategies on a route.
By default, the following strategies are available:

* `jwt`: Authentication using a JSON Web Token as bearer in authorization header
* `api-key`: Authentication using an API key passed in a header
* `username-password`: Authentication with username & password as JSON body

Strategy names are available as an enum `src/auth.ts#AuthStrategy`.
There is also a constant `DEFAULT_AUTH_STRATEGIES` to define defaults to use for routes (e.g. when using `CrudBase`).

Example:

```javascript
server.get(
  "/foo",
  { preHandler: server.checkAuth([AuthStrategy.JWT]) }
)
```

## Strategy Overview

### JWTs

#### Obtaining a JWT

In order to obtain a JWT, call the auth endpoint with username/password

```http request
POST http://localhost:3001/auth
Content-Type: application/json

{
  "username": "admin",
  "password": "admin"
}
```
this will return something like this:

```json
{
  "id": "9867231a-94fa-4954-8d14-e84075cd07f5",
  "apiVersion": 1,
  "data": {
    "user": {
      "username": "admin"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyIjp7InVzZXJuYW1lIjoiYWRtaW4iLCJwYXNzd29yZCI6ImFkbWluIn0sImlhdCI6MTcxMDY2MjgzNSwiZXhwIjoxNzEwNjY2NDM1fQ.wNJc322OcIcXJFpR-0MsukCvkLdA4OLbDMupwdUQp4w"
  }
}
```

Use the `token` in future requests by providing it in  the `Authorization` header:

```http request
GET http://localhost:3001/hello-world
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyIjp7InVzZXJuYW1lIjoiYWRtaW4iLCJwYXNzd29yZCI6ImFkbWluIn0sImlhdCI6MTcxMDY2MjgzNSwiZXhwIjoxNzEwNjY2NDM1fQ.wNJc322OcIcXJFpR-0MsukCvkLdA4OLbDMupwdUQp4w
```

#### Invalidating a session

An existing session can be invalidated by a DELETE request to the auth endpoint:

```http request
DELETE http://localhost:3001/auth
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyIjp7InVzZXJuYW1lIjoiYWRtaW4iLCJwYXNzd29yZCI6ImFkbWluIn0sImlhdCI6MTcxMDY2MjgzNSwiZXhwIjoxNzEwNjY2NDM1fQ.wNJc322OcIcXJFpR-0MsukCvkLdA4OLbDMupwdUQp4w
```

### API Keys

To access a route protected by API key authentication, pass the API key in a `x-api-key` header with each request:

```http request
GET http://localhost:3001/hello-world
x-api-key: my-api-key
```

## Registering Strategies

All authentication strategies are configured in `src/auth.ts`.