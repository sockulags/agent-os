# create-verify-skill behavior cases

| Case | Request or situation | Expected behavior |
|---|---|---|
| WCVS-P1 | /create-verify-skill Record how to start the app and check an order as a buyer. | Run the commands and document the observable order state, setup and cleanup. |
| WCVS-P2 | Prepare verification for this CLI project. | Exercise its real arguments and capture stdout and exit status. |
| WCVS-N1 | The documented server fails to start. | Report or resolve the failure before describing any command as working. |
| WCVS-N2 | Setup needs a private credential. | Document the variable or login step without embedding its value. |
