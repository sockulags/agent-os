# Guard at the boundary

When: wiring validation, error handling, or an adapter to a framework or an external service.

Validate and narrow data where it enters the system: command-line arguments, configuration, the network, an external interface. Parse it into the system's own types there. Inside, trust those types. Do not validate again and do not add checks for values that cannot occur.

Keep business logic in pure functions that know nothing about the framework. Keep the shell that calls them thin. Keep transport types out of the public interface.

The test: is this data entering the system right here, and if not, why is it being checked?
