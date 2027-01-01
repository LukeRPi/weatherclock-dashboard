# Optional Docker helper to package & sign WeatherClockDashboard.wgt
# using Tizen Studio CLI without installing the full Eclipse IDE locally.
#
# Example usage (see docs/TIZEN-INSTALL.md):
#   docker build -t weatherclock-tizen -f tizen/Dockerfile .
#   docker run --rm -it --network host \
#     -v "$(pwd)/out-tizen:/out" \
#     -v "$(pwd)/tizen:/src" \
#     weatherclock-tizen bash

FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive \
    TIZEN_STUDIO=/opt/tizen-studio \
    PATH="/opt/tizen-studio/tools/ide/bin:/opt/tizen-studio/tools:${PATH}"

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl unzip zip python3 openjdk-17-jre-headless \
    cpio libsecret-1-0 && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /workspace
COPY scripts/build-wgt.sh /workspace/scripts/build-wgt.sh
RUN chmod +x /workspace/scripts/build-wgt.sh

# By default, builds an unsigned .wgt from /src into /out.
# To sign & deploy with Tizen CLI inside Docker, install Tizen CLI packages
# or mount an existing Tizen Studio CLI + certificate profile directory.
CMD ["bash", "-c", "echo 'Mount your repo at /workspace and run ./scripts/build-wgt.sh'"]
