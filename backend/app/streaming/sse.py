import asyncio
import inspect
from collections.abc import AsyncIterator, Awaitable, Callable

from fastapi import Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

OnDisconnect = Callable[[], Awaitable[None] | None]


def _encode_sse_message(data: str, event_name: str = "message") -> str:
    # SSE framing: one event per block separated by a blank line.
    return f"event: {event_name}\ndata: {data}\n\n"


async def _stream(
    *,
    request: Request,
    events: AsyncIterator[BaseModel],
    on_disconnect: OnDisconnect | None,
) -> AsyncIterator[str]:
    disconnect_called = False

    async def maybe_disconnect_cleanup() -> None:
        nonlocal disconnect_called
        if disconnect_called or on_disconnect is None:
            return
        result = on_disconnect()
        if inspect.isawaitable(result):
            await result
        disconnect_called = True

    try:
        async for event in events:
            yield _encode_sse_message(event.model_dump_json())
            if await request.is_disconnected():
                await maybe_disconnect_cleanup()
                break
            await asyncio.sleep(0)
    except asyncio.CancelledError:
        await maybe_disconnect_cleanup()
        raise
    finally:
        if await request.is_disconnected():
            await maybe_disconnect_cleanup()


def sse_response(
    *,
    request: Request,
    events: AsyncIterator[BaseModel],
    on_disconnect: OnDisconnect | None = None,
) -> StreamingResponse:
    headers = {
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
    }
    return StreamingResponse(
        _stream(request=request, events=events, on_disconnect=on_disconnect),
        media_type="text/event-stream",
        headers=headers,
    )
