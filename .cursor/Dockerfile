FROM node:22-bookworm-slim

RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        git \
        curl \
        ca-certificates \
        build-essential \
        python3 \
        postgresql \
        postgresql-client \
        sudo \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable

# Cloud Agent runs as ubuntu; grant passwordless sudo for postgres service control.
RUN useradd -m -s /bin/bash ubuntu \
    && echo 'ubuntu ALL=(ALL) NOPASSWD: ALL' >> /etc/sudoers

USER ubuntu
WORKDIR /workspace
