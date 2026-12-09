# Codespaces 临时部署（原 Node / MongoDB / YOLO 架构）

本配置沿用原项目的账户系统、MongoDB replica set 和 YOLO-World Large v2 + CLIP。
它不是 `deepspace-migration` 云端改写版。Codespaces 是开发环境，不能保证评分期间持续在线。

## 创建与启动

在 GitHub 仓库选择包含本配置的 `kaiyue-yang` 分支，然后创建 Codespace。
先检查个人 Codespaces 剩余额度；配置最低要求为 2 核 / 8 GB 内存。

`.devcontainer/setup.sh` 首次安装 Node/Python 依赖和真实模型权重。
`.devcontainer/start.sh` 每次启动恢复 MongoDB、Python 模型和网站。
首次准备可能需要数分钟；只有两个健康接口都成功，才输出 ready。

如自动准备失败，在 Codespaces 的 Linux 终端运行：

```bash
bash .devcontainer/setup.sh
bash .devcontainer/start.sh
```

查看状态：

```bash
curl --fail http://127.0.0.1:3000/api/health
curl --fail http://127.0.0.1:8001/health
tail -n 40 .local/codespaces/mongo.log
tail -n 40 .local/codespaces/recognition.log
tail -n 40 .local/codespaces/web.log
```

## 公开网站

准备完成后，仅将 Ports 面板中的 **3000** 设为 Public。
内部端口协议保留 HTTP；GitHub 的外部转发地址提供 HTTPS。
不要公开 27017 数据库端口或 8001 模型端口。

网址形如 `https://<codespace-name>-3000.app.github.dev`。
注册新账号后验证真实识别、编辑结果、确认入库、刷新持久化及好友共享。
本地电脑的私有账号、库存和照片不会被自动上传。

## 重启、存储与费用边界

- 从 https://github.com/codespaces 重启原 Codespace。启动脚本会恢复三个服务。
- MongoDB 数据在工作区 `.local/mongodb/`，模型在 `services/recognition/.cache/`；均不提交 Git。
- 停止 Codespace 会使网站离线。删除 Codespace 会删除其未另行备份的数据。
- 重新创建另一个 Codespace 会产生新的环境和地址，不能当作原数据库的恢复。
- 免费计算和存储额度有限；停止计算后，保留的 Codespace 仍使用存储额度。
- 自动停止和最长运行时长遵循 GitHub 当前政策，不通过保活脚本绕过。

官方说明：
[端口转发](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace)、
[空闲超时](https://docs.github.com/en/codespaces/setting-your-user-preferences/setting-your-timeout-period-for-github-codespaces)、
[免费额度](https://docs.github.com/en/billing/reference/product-usage-included)。

本文件描述部署方法，不代表已经完成线上验收；实际部署状态应在交付时另行确认。
