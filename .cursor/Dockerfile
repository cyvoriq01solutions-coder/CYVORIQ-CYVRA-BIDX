FROM node:20-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
      git \
      curl \
      build-essential \
      python3 \
      postgresql \
      postgresql-contrib \
      sudo \
    && rm -rf /var/lib/apt/lists/* \
    && echo "ubuntu ALL=(postgres) NOPASSWD:ALL" >> /etc/sudoers.d/ubuntu-postgres \
    && echo "ubuntu ALL=(ALL) NOPASSWD: /usr/bin/pg_ctlcluster, /usr/sbin/service, /usr/bin/pg_isready" >> /etc/sudoers.d/ubuntu-postgres \
    && chmod 0440 /etc/sudoers.d/ubuntu-postgres

USER ubuntu
