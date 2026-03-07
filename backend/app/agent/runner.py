"""Compatibility wrapper for older imports.

Hexagonal lifecycle is now implemented in app.application.run_agent.RunAgentUseCase.
"""

from app.application.run_agent import RunAgentUseCase


class AgentRunner(RunAgentUseCase):
    pass
